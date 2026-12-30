using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using SecuGen.FDxSDKPro.Windows;

namespace KakaoNexus.SecuGenHelper;

internal sealed class EnrolledTemplateInput
{
    [JsonPropertyName("employee_code")]
    public string EmployeeCode { get; set; } = string.Empty;

    [JsonPropertyName("template_hash")]
    public string TemplateHash { get; set; } = string.Empty;

    [JsonPropertyName("template_b64")]
    public string TemplateB64 { get; set; } = string.Empty;
}

internal static class Program
{
    private static readonly JsonSerializerOptions JsonOpts = new()
    {
        PropertyNamingPolicy = null,
        WriteIndented = false,
    };

    private static int Main(string[] args)
    {
        if (args.Length == 0)
        {
            WriteJson(new { ok = false, error_code = "USAGE", message = "Uso: SecuGenHelper <info|led|capture-enroll|capture-verify> [opciones]" });
            return 2;
        }

        string command = args[0].Trim().ToLowerInvariant();
        int timeoutMs = GetIntArg(args, "--timeout", 15000);
        int minQuality = GetIntArg(args, "--quality", 50);
        string secLevelStr = GetStringArg(args, "--security", "NORMAL");

        try
        {
            return command switch
            {
                "info" => RunInfo(),
                "led" => RunLed(args.Length > 1 ? args[1] : "off"),
                "capture-enroll" => RunCaptureEnroll(timeoutMs, minQuality),
                "capture-verify" => RunCaptureVerify(timeoutMs, minQuality, secLevelStr),
                _ => Fail("UNKNOWN_COMMAND", $"Comando desconocido: {command}", 2),
            };
        }
        catch (Exception ex)
        {
            return Fail("UNHANDLED_EXCEPTION", ex.Message, 1);
        }
    }

    private static (SGFingerPrintManager fpm, SGFPMDeviceInfoParam info, string detectedModel) OpenScanner()
    {
        var fpm = new SGFingerPrintManager();

        // Priorizar FDU03 (SecuGen Hamster Plus) y fallback a DEV_AUTO
        int err = fpm.Init(SGFPMDeviceName.DEV_FDU03);
        string model = "SecuGen Hamster Plus (FDU03)";
        if (err != (int)SGFPMError.ERROR_NONE)
        {
            err = fpm.Init(SGFPMDeviceName.DEV_AUTO);
            model = "SecuGen USB Auto-Detected";
        }
        if (err != (int)SGFPMError.ERROR_NONE)
        {
            throw new InvalidOperationException($"Error Init() del SDK SecuGen: codigo {err} ({(SGFPMError)err})");
        }

        err = fpm.OpenDevice((int)SGFPMPortAddr.USB_AUTO_DETECT);
        if (err != (int)SGFPMError.ERROR_NONE)
        {
            throw new InvalidOperationException($"No se pudo abrir el lector USB SecuGen: codigo {err} ({(SGFPMError)err}). Verifica conexion USB y driver.");
        }

        var info = new SGFPMDeviceInfoParam();
        err = fpm.GetDeviceInfo(info);
        if (err != (int)SGFPMError.ERROR_NONE)
        {
            fpm.CloseDevice();
            throw new InvalidOperationException($"Error GetDeviceInfo(): codigo {err} ({(SGFPMError)err})");
        }

        return (fpm, info, model);
    }

    private static int RunInfo()
    {
        SGFingerPrintManager? fpm = null;
        try
        {
            var (mgr, info, model) = OpenScanner();
            fpm = mgr;
            string serial = ExtractSerial(info.DeviceSN);
            WriteJson(new
            {
                ok = true,
                model,
                device_id_usb = info.DeviceID,
                serial_number = serial,
                image_width = info.ImageWidth,
                image_height = info.ImageHeight,
                image_dpi = info.ImageDPI,
                fw_version = $"0x{info.FWVersion:X}",
                brightness = info.Brightness,
                contrast = info.Contrast,
                gain = info.Gain,
            });
            return 0;
        }
        catch (Exception ex)
        {
            return Fail("DEVICE_OPEN_FAILED", ex.Message, 1);
        }
        finally
        {
            SafeClose(fpm);
        }
    }

    private static int RunLed(string state)
    {
        SGFingerPrintManager? fpm = null;
        try
        {
            var (mgr, _, _) = OpenScanner();
            fpm = mgr;
            bool on = state.Equals("on", StringComparison.OrdinalIgnoreCase) || state == "1" || state.Equals("true", StringComparison.OrdinalIgnoreCase);
            int err = fpm.SetLedOn(on);
            if (err != (int)SGFPMError.ERROR_NONE)
            {
                return Fail("LED_ERROR", $"SetLedOn({on}) fallo con codigo {err}", 1);
            }
            WriteJson(new { ok = true, led_on = on });
            return 0;
        }
        catch (Exception ex)
        {
            return Fail("LED_ERROR", ex.Message, 1);
        }
        finally
        {
            SafeClose(fpm);
        }
    }

    private static int RunCaptureEnroll(int timeoutMs, int minQuality)
    {
        SGFingerPrintManager? fpm = null;
        byte[]? img1 = null;
        byte[]? img2 = null;
        byte[]? tpl1 = null;
        byte[]? tpl2 = null;

        try
        {
            var (mgr, info, model) = OpenScanner();
            fpm = mgr;

            int imgSize = info.ImageWidth * info.ImageHeight;
            img1 = new byte[imgSize];
            img2 = new byte[imgSize];
            tpl1 = new byte[400];
            tpl2 = new byte[400];

            Console.Error.WriteLine("[bio-01] Captura 1/2: coloca el dedo firmemente sobre el sensor SecuGen Hamster Plus...");
            fpm.SetLedOn(true);
            int err = fpm.GetImageEx(img1, timeoutMs, 0, minQuality);
            if (err != (int)SGFPMError.ERROR_NONE)
            {
                return Fail(MapErrorCode(err), $"Captura 1/2 fallo: {(SGFPMError)err} (codigo {err})", 1);
            }

            int q1 = 0;
            fpm.GetImageQuality(info.ImageWidth, info.ImageHeight, img1, ref q1);
            err = fpm.CreateTemplate(null, img1, tpl1);
            if (err != (int)SGFPMError.ERROR_NONE)
            {
                return Fail("TEMPLATE_EXTRACT_FAILED", $"CreateTemplate 1/2 fallo: {(SGFPMError)err} (codigo {err})", 1);
            }

            Console.Error.WriteLine($"[bio-01] Captura 1/2 OK (calidad {q1}/100). Retira el dedo brevemente...");
            fpm.SetLedOn(false);
            Thread.Sleep(1500);

            Console.Error.WriteLine("[bio-01] Captura 2/2: vuelve a colocar el MISMO dedo sobre el sensor...");
            fpm.SetLedOn(true);
            err = fpm.GetImageEx(img2, timeoutMs, 0, minQuality);
            fpm.SetLedOn(false);
            if (err != (int)SGFPMError.ERROR_NONE)
            {
                return Fail(MapErrorCode(err), $"Captura 2/2 fallo: {(SGFPMError)err} (codigo {err})", 1);
            }

            int q2 = 0;
            fpm.GetImageQuality(info.ImageWidth, info.ImageHeight, img2, ref q2);
            err = fpm.CreateTemplate(null, img2, tpl2);
            if (err != (int)SGFPMError.ERROR_NONE)
            {
                return Fail("TEMPLATE_EXTRACT_FAILED", $"CreateTemplate 2/2 fallo: {(SGFPMError)err} (codigo {err})", 1);
            }

            bool matched = false;
            err = fpm.MatchTemplate(tpl1, tpl2, SGFPMSecurityLevel.NORMAL, ref matched);
            if (err != (int)SGFPMError.ERROR_NONE)
            {
                return Fail("MATCH_ERROR", $"MatchTemplate entre capturas fallo: {(SGFPMError)err}", 1);
            }

            int selfScore = 0;
            fpm.GetMatchingScore(tpl1, tpl2, ref selfScore);

            if (!matched)
            {
                return Fail("ENROLL_MISMATCH", $"Las 2 capturas no coincidieron (score={selfScore}). Repite el enrolamiento con el mismo dedo.", 1);
            }

            string templateHash = ComputeSha256(tpl1);
            string templateB64 = Convert.ToBase64String(tpl1);

            WriteJson(new
            {
                ok = true,
                model,
                serial_number = ExtractSerial(info.DeviceSN),
                template_hash = templateHash,
                template_b64 = templateB64,
                quality_1 = q1,
                quality_2 = q2,
                self_match_score = selfScore,
                confidence = NormalizeScoreToConfidence(selfScore),
            });
            return 0;
        }
        catch (Exception ex)
        {
            return Fail("ENROLL_ERROR", ex.Message, 1);
        }
        finally
        {
            ZeroBuffer(img1);
            ZeroBuffer(img2);
            ZeroBuffer(tpl1);
            ZeroBuffer(tpl2);
            SafeClose(fpm);
        }
    }

    private static int RunCaptureVerify(int timeoutMs, int minQuality, string secLevelStr)
    {
        SGFingerPrintManager? fpm = null;
        byte[]? img = null;
        byte[]? liveTpl = null;

        try
        {
            string stdinJson = Console.In.ReadToEnd();
            var enrolled = string.IsNullOrWhiteSpace(stdinJson)
                ? new List<EnrolledTemplateInput>()
                : JsonSerializer.Deserialize<List<EnrolledTemplateInput>>(stdinJson) ?? new List<EnrolledTemplateInput>();

            var secuLevel = ParseSecurityLevel(secLevelStr);
            var (mgr, info, model) = OpenScanner();
            fpm = mgr;

            int imgSize = info.ImageWidth * info.ImageHeight;
            img = new byte[imgSize];
            liveTpl = new byte[400];

            Console.Error.WriteLine("[bio-01] Esperando huella fisica en SecuGen Hamster Plus...");
            fpm.SetLedOn(true);
            int err = fpm.GetImageEx(img, timeoutMs, 0, minQuality);
            fpm.SetLedOn(false);

            if (err != (int)SGFPMError.ERROR_NONE)
            {
                return Fail(MapErrorCode(err), $"Lectura de huella fallo: {(SGFPMError)err} (codigo {err})", 1);
            }

            int imgQuality = 0;
            fpm.GetImageQuality(info.ImageWidth, info.ImageHeight, img, ref imgQuality);

            err = fpm.CreateTemplate(null, img, liveTpl);
            if (err != (int)SGFPMError.ERROR_NONE)
            {
                return Fail("TEMPLATE_EXTRACT_FAILED", $"CreateTemplate fallo: {(SGFPMError)err} (codigo {err})", 1);
            }

            EnrolledTemplateInput? bestCandidate = null;
            int bestScore = 0;
            bool bestMatched = false;

            foreach (var candidate in enrolled)
            {
                if (string.IsNullOrWhiteSpace(candidate.TemplateB64))
                {
                    continue;
                }

                byte[] refTpl = Convert.FromBase64String(candidate.TemplateB64);
                try
                {
                    bool matched = false;
                    int mErr = fpm.MatchTemplate(refTpl, liveTpl, secuLevel, ref matched);
                    int score = 0;
                    fpm.GetMatchingScore(refTpl, liveTpl, ref score);

                    if (mErr == (int)SGFPMError.ERROR_NONE && matched && score >= bestScore)
                    {
                        bestMatched = true;
                        bestScore = score;
                        bestCandidate = candidate;
                    }
                    else if (!bestMatched && score > bestScore)
                    {
                        bestScore = score;
                    }
                }
                finally
                {
                    ZeroBuffer(refTpl);
                }
            }

            int confidence = NormalizeScoreToConfidence(bestScore);

            if (bestMatched && bestCandidate is not null)
            {
                WriteJson(new
                {
                    ok = true,
                    matched = true,
                    model,
                    employee_code = bestCandidate.EmployeeCode,
                    template_hash = bestCandidate.TemplateHash,
                    confidence = Math.Max(confidence, 1),
                    raw_score = bestScore,
                    image_quality = imgQuality,
                });
            }
            else
            {
                WriteJson(new
                {
                    ok = true,
                    matched = false,
                    model,
                    employee_code = "",
                    confidence,
                    raw_score = bestScore,
                    image_quality = imgQuality,
                });
            }

            return 0;
        }
        catch (Exception ex)
        {
            return Fail("VERIFY_ERROR", ex.Message, 1);
        }
        finally
        {
            ZeroBuffer(img);
            ZeroBuffer(liveTpl);
            SafeClose(fpm);
        }
    }

    private static string ComputeSha256(byte[] data)
    {
        byte[] hash = SHA256.HashData(data);
        return $"sha256:{Convert.ToHexString(hash).ToLowerInvariant()}";
    }

    private static int NormalizeScoreToConfidence(int sgScore)
    {
        // SecuGen SG400 score va de 0 a 199
        int clamped = Math.Clamp(sgScore, 0, 199);
        return (int)Math.Round(clamped * 100.0 / 199.0);
    }

    private static SGFPMSecurityLevel ParseSecurityLevel(string value)
    {
        return value.Trim().ToUpperInvariant() switch
        {
            "LOWEST" => SGFPMSecurityLevel.LOWEST,
            "LOWER" => SGFPMSecurityLevel.LOWER,
            "LOW" => SGFPMSecurityLevel.LOW,
            "BELOW_NORMAL" => SGFPMSecurityLevel.BELOW_NORMAL,
            "ABOVE_NORMAL" => SGFPMSecurityLevel.ABOVE_NORMAL,
            "HIGH" => SGFPMSecurityLevel.HIGH,
            "HIGHER" => SGFPMSecurityLevel.HIGHER,
            "HIGHEST" => SGFPMSecurityLevel.HIGHEST,
            _ => SGFPMSecurityLevel.NORMAL,
        };
    }

    private static string MapErrorCode(int err)
    {
        return err switch
        {
            (int)SGFPMError.ERROR_TIME_OUT => "TIMEOUT",
            (int)SGFPMError.ERROR_DEVICE_NOT_FOUND => "DEVICE_NOT_FOUND",
            (int)SGFPMError.ERROR_WRONG_IMAGE => "POOR_IMAGE_QUALITY",
            _ => $"SDK_ERROR_{err}",
        };
    }

    private static string ExtractSerial(byte[]? raw)
    {
        if (raw is null || raw.Length == 0) return "UNKNOWN";
        return Encoding.ASCII.GetString(raw).TrimEnd('\0', ' ');
    }

    private static void SafeClose(SGFingerPrintManager? fpm)
    {
        if (fpm is null) return;
        try { fpm.SetLedOn(false); } catch { /* ignore */ }
        try { fpm.CloseDevice(); } catch { /* ignore */ }
    }

    private static void ZeroBuffer(byte[]? buf)
    {
        if (buf is not null)
        {
            Array.Clear(buf, 0, buf.Length);
        }
    }

    private static int GetIntArg(string[] args, string flag, int fallback)
    {
        string raw = GetStringArg(args, flag, string.Empty);
        return int.TryParse(raw, out int parsed) ? parsed : fallback;
    }

    private static string GetStringArg(string[] args, string flag, string fallback)
    {
        for (int i = 1; i < args.Length - 1; i++)
        {
            if (args[i].Equals(flag, StringComparison.OrdinalIgnoreCase))
            {
                return args[i + 1];
            }
        }
        return fallback;
    }

    private static int Fail(string code, string message, int exitCode)
    {
        WriteJson(new { ok = false, error_code = code, message });
        return exitCode;
    }

    private static void WriteJson(object payload)
    {
        Console.Out.WriteLine(JsonSerializer.Serialize(payload, JsonOpts));
    }
}
