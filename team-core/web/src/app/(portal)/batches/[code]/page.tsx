import { BatchCertificateView } from '@/modules/batches/batch-certificate-view';

export default async function BatchCertificatePage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  return <BatchCertificateView code={decodeURIComponent(code)} />;
}
