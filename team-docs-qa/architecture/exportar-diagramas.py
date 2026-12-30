"""Exportaciones PNG de los mapas C4 y despliegue (resúmenes visuales).
Fuente semántica: Mermaid en los .md contiguos. No requieren despliegue.
Python + PyMuPDF. Ejecutar desde cualquier ubicación: python exportar-diagramas.py.
"""
from pathlib import Path
from math import atan2, cos, sin, pi
import pymupdf as fitz

DIR = Path(__file__).resolve().parent
INK=(.10,.16,.22); MUT=(.31,.37,.43); LINE=(.29,.38,.45)
BLUE=(.12,.32,.51); SOFT=(.92,.96,.99); DARK=(.10,.22,.34)
GREEN=(.07,.39,.35); GSOFT=(.90,.96,.94)
AMBER=(.64,.35,.08); ASOFT=(1,.96,.88)
BG=(.97,.98,.99); WHITE=(1,1,1); BORDER=(.74,.80,.85)
FONT="helv"; BOLD="hebo"

class Diagram:
    def __init__(self, width, height, title, subtitle):
        self.doc=fitz.open()
        self.p=self.doc.new_page(width=width,height=height)
        self.w=width; self.h=height
        self.p.draw_rect(self.p.rect, color=None, fill=BG)
        self.p.draw_rect(fitz.Rect(0,0,width,8),color=None,fill=GREEN)
        self.text((40,27,width-40,67),title,29,bold=True)
        self.text((40,72,width-40,105),subtitle,15,color=MUT)
    def text(self,rect,s,size=15,bold=False,color=INK,align=0):
        r=fitz.Rect(*rect)
        v=self.p.insert_textbox(r,s,fontsize=size,fontname=BOLD if bold else FONT,
                                color=color,align=align,lineheight=1.0)
        while v < -0.01 and size > 9:
            size -= 0.5
            v=self.p.insert_textbox(r,s,fontsize=size,fontname=BOLD if bold else FONT,color=color,align=align,lineheight=1.0)
        if v < -0.01:
            raise ValueError(f"text overflow {s!r}: {v:.2f}; {rect}")
    def frame(self,x,y,w,h,title,desc="",color=BORDER):
        self.p.draw_rect(fitz.Rect(x,y,x+w,y+h),color=color,fill=WHITE,dashes="[7 4] 0",width=1.3)
        self.text((x+14,y+10,x+w-14,y+34),title,15,True,color=DARK)
        if desc: self.text((x+14,y+35,x+w-14,y+56),desc,12,color=MUT)
    def node(self,x,y,w,h,title,body="",kind="code"):
        palette={"code":(SOFT,BLUE),"external":(WHITE,LINE),"objective":(ASOFT,AMBER),
                 "data":(GSOFT,GREEN),"main":(DARK,DARK)}
        fill,stroke=palette[kind]
        self.p.draw_rect(fitz.Rect(x,y,x+w,y+h),color=stroke,fill=fill,width=1.8,
                         dashes="[6 4] 0" if kind=="objective" else None)
        fg=WHITE if kind=="main" else INK
        self.text((x+12,y+10,x+w-12,y+37),title,17,True,fg,1)
        if body: self.text((x+12,y+40,x+w-12,y+h-8),body,13,color=WHITE if kind=="main" else MUT,align=1)
    def edge(self,*points,goal=False,both=False,label=None,labelxy=None):
        color=AMBER if goal else LINE
        dashes="[7 5] 0" if goal else None
        p=[fitz.Point(*q) for q in points]
        self.p.draw_polyline(p,color=color,width=1.7,dashes=dashes)
        def arrow(a,b):
            t=atan2(b.y-a.y,b.x-a.x)
            l=9
            left=fitz.Point(b.x-l*cos(t-pi/6),b.y-l*sin(t-pi/6))
            right=fitz.Point(b.x-l*cos(t+pi/6),b.y-l*sin(t+pi/6))
            self.p.draw_polyline([left,b,right],color=color,width=1.7)
        arrow(p[-2],p[-1])
        if both: arrow(p[1],p[0])
        if label:
            x,y,w=labelxy
            self.p.draw_rect(fitz.Rect(x,y,x+w,y+23),fill=WHITE,color=None)
            self.text((x+3,y+2,x+w-3,y+22),label,11,color=color,align=1)
    def legend(self, note=""):
        y=self.h-54
        self.p.draw_line(fitz.Point(40,y-10),fitz.Point(self.w-40,y-10),color=BORDER,width=.8)
        self.p.draw_line(fitz.Point(42,y+6),fitz.Point(85,y+6),color=LINE,width=2)
        self.text((92,y-3,400,y+22),"Relación de diseño / código identificado",12,color=MUT)
        self.p.draw_line(fitz.Point(420,y+6),fitz.Point(463,y+6),color=AMBER,width=2,dashes="[7 5] 0")
        self.text((470,y-3,850,y+22),"Objetivo o integración aún por validar",12,color=MUT)
        if note: self.text((870,y-3,self.w-40,y+33),note,12,color=MUT,align=2)
    def save(self,name):
        self.p.get_pixmap(matrix=fitz.Matrix(1.5,1.5),alpha=False).save(DIR/name)
        self.doc.close()

def contexto():
    d=Diagram(1500,790,"C4 | Nivel 1 · Contexto","KAKAO NEXUS · Aurea Kakao S.A. · Alcance funcional en Machala, Guayaquil y Quito")
    d.frame(40,130,360,565,"PERSONAS")
    d.frame(1100,130,360,565,"SISTEMAS EXTERNOS")
    d.edge((382,220),(460,220),(460,280),(500,280), label="KPIs / aprobación",labelxy=(399,189,105))
    d.edge((382,330),(475,330),(475,350),(500,350),label="Recepción / QR",labelxy=(400,300,95))
    d.edge((382,440),(475,440),(475,420),(500,420),label="CRM / ERP",labelxy=(401,445,90))
    d.edge((382,550),(460,550),(460,490),(500,490),label="Reglas / auditoría",labelxy=(396,558,108))
    d.edge((1118,225),(1050,225),(1050,300),(1000,300),goal=True,label="MQTT 5",labelxy=(1010,197,94))
    d.edge((1118,385),(1000,385),goal=True,label="Evento / hash",labelxy=(1007,352,99))
    d.edge((1000,475),(1050,475),(1050,545),(1118,545),goal=True,label="Consulta controlada",labelxy=(1002,554,111))
    for y,t,b in [(176,"Gerencia general / sede","Decide y aprueba · Web y móvil"),(286,"Operador de bodega","Recepción, QR y trazabilidad"),(396,"Vendedor CRM","Gestiona clientes y ventas"),(506,"Administrador / auditor","Gobierno de identidad y auditoría")]:
        d.node(58,y,324,88,t,b,"external")
    d.node(500,245,500,280,"KAKAO NEXUS","Sistema de información gerencial\nERP · CRM · SCM · Workflow\nDocumentos · Auditoría · IoT · BI · IA\nAcceso por rol y sede","main")
    d.node(1118,181,324,88,"Sensores de campo","Clima, puerta y nivel de tolva","objective")
    d.node(1118,341,324,88,"Terminal bio-01","Acceso físico y firma biométrica","objective")
    d.node(1118,501,324,88,"Proveedor de IA","Intercambiable, sin datos crudos de huella","objective")
    d.legend("Contexto conceptual · 29/12/2026")
    d.save("c4-01-context.png")

def contenedores():
    d=Diagram(1700,1120,"C4 | Nivel 2 · Contenedores","Vista resumida del SIG · Base de código d2111b42 · No certifica despliegue")
    d.frame(40,230,1620,800,"")
    d.text((60,987,850,1015),"LÍMITE DEL SISTEMA KAKAO NEXUS",15,True,color=DARK)
    # Usuarios externos y entradas.
    d.node(70,125,290,86,"Personas","Web y móvil · roles y sedes","external")
    d.node(705,125,290,86,"Sensores + bio-01","Campo / MQTT 5","objective")
    d.node(1325,125,290,86,"Proveedor IA","Local o remoto por confirmar","objective")
    # Edges between layers, route through whitespace.
    d.edge((155,211),(155,300))
    d.edge((275,211),(275,250),(460,250),(460,300))
    d.edge((200,395),(200,430),(350,430),(350,492),label="REST / WS / SSE",labelxy=(225,402,130))
    d.edge((460,395),(460,492))
    d.edge((850,211),(850,300),goal=True)
    d.edge((995,348),(1055,348),goal=True)
    d.edge((1190,395),(1190,440),(610,440),(610,520),(590,520),goal=True,label="Eventos / API interna",labelxy=(820,413,185))
    d.edge((1190,395),(1190,686),(740,686),(740,750),goal=True,label="Telemetría IoT",labelxy=(915,662,125))
    d.edge((1460,492),(1460,211),goal=True)
    d.edge((590,550),(1325,550),goal=True,both=True,label="Proxy y herramientas REST / JWT",labelxy=(690,523,235))
    d.edge((260,598),(260,750),label="Prisma",labelxy=(226,642,72))
    d.edge((380,598),(380,685),(425,685),(425,750),label="Caché",labelxy=(360,650,80))
    d.edge((500,598),(500,660),(605,660),(605,750),label="Outbox / AMQP",labelxy=(460,630,128))
    d.edge((650,750),(650,713),(1030,713),(1030,420),(1120,420),(1120,395),goal=True,label="rules.updated",labelxy=(835,716,120))
    d.edge((835,800),(915,800),goal=True,both=True,label="ETL",labelxy=(844,771,62))
    d.edge((835,845),(860,845),(860,935),(935,935),goal=True,label="analytics",labelxy=(840,905,95))
    d.edge((590,580),(650,580),(650,635),(1415,635),(1415,750),label="OTLP",labelxy=(1315,608,70))
    d.edge((1415,840),(1415,900))
    d.node(70,300,260,95,"Web Next.js 16","React 19 · Portal gerencial","code")
    d.node(350,300,220,95,"App móvil","Expo / React Native","code")
    d.node(705,300,290,95,"EMQX","Broker MQTT 5 · ACL / TLS","objective")
    d.node(1055,300,270,95,"Ingesta IoT","Validación, reglas y deduplicación","objective")
    d.node(170,492,420,106,"Backend NestJS 11","REST /api/v1 · RBAC / SoD\nERP, SCM, CRM, workflow, auditoría","main")
    d.node(1325,492,290,106,"Servicio IA","AiProvider / tool-calling\nObjetivo de integración","objective")
    d.node(70,750,245,90,"PostgreSQL 18","TimescaleDB · public","data")
    d.node(330,750,180,90,"Redis 7","Caché / coordinación","data")
    d.node(525,750,185,90,"RabbitMQ","Eventos / outbox","data")
    # Small schema-specific store shares same PostgreSQL instance, not a second database.
    d.node(725,750,110,120,"PG","iot / analytics\nMisma instancia","data")
    d.node(915,750,260,90,"ETL / ML","Modelo estrella / pronóstico","objective")
    d.node(935,895,250,90,"Metabase","Contenedor declarado · BI pendiente","objective")
    d.node(1280,750,270,90,"OTel Collector","OTLP y pipelines","code")
    d.node(1280,900,270,90,"Observabilidad","Grafana, Tempo, Loki, Prometheus","code")
    d.text((70,884,810,940),"Los bloques PostgreSQL representan una sola instancia con tres esquemas: public, iot y analytics. ETL integra datos Core e IoT.",14,color=MUT)
    d.legend("Resumen; mapa de relaciones completo en c4-02-containers.md")
    d.save("c4-02-containers.png")

def componentes():
    d=Diagram(1700,1260,"C4 | Nivel 3 · Componentes","Backend NestJS: módulos identificados en código · Ingesta MQTT: diseño objetivo separado")
    d.frame(40,172,1620,650,"A · CONTENEDOR BACKEND NESTJS 11","Controladores, servicios y adaptadores de infraestructura")
    d.node(70,116,245,46,"Web / móvil","","external")
    d.node(1160,116,220,46,"Ingesta IoT","","objective")
    d.node(1410,116,220,46,"Servicio IA","","objective")
    d.edge((192,162),(192,168),(770,168),(770,225))
    d.edge((1270,162),(1270,214),(1215,214),(1215,355),goal=True)
    d.edge((1520,162),(1520,355),goal=True,both=True)
    d.node(70,225,1010,76,"Capa HTTP /api/v1","JWT · roles · sede · DTO · rate-limit · trace_id","main")
    d.edge((575,301),(575,323),(160,323),(160,355))
    for x in (375,590,805,1020):
        d.edge((575,323),(x,323),(x,355))
    d.edge((1080,263),(1215,263),(1215,355))
    d.edge((1080,278),(1520,278),(1520,355))
    for x,y,t,b in [(70,355,"Auth + Sites","Identidad, sede, usuarios"),(285,355,"CRM","Clientes, oportunidades"),(500,355,"ERP","Venta, inventario, kardex"),(715,355,"SCM","Compras y recepción"),(930,355,"Approvals","SoD, decisión, firma"),(70,475,"Documents","MIME y SHA-256"),(285,475,"Rules","Reglas / rules.updated"),(500,475,"Chaos + Health","Demo / readiness"),(715,475,"Audit","Evento y decisión")]:
        d.node(x,y,195,94,t,b)
    d.node(1145,355,210,94,"IoT Bridge","Alertas · tools · WS/SSE")
    d.node(1410,355,220,94,"AI Proxy","Timeout / circuit breaker")
    d.edge((1145,410),(1125,410),label=None)
    d.edge((1025,449),(1025,462),(812,462),(812,475))
    for x in (167,382,597,812):
        d.edge((x,569),(x,600),(600,600),(600,630))
    d.edge((900,430),(925,430),(925,600),(995,600),(995,630))
    d.edge((1520,449),(1520,600),(995,600),(995,630))
    d.edge((1215,449),(1215,590),(700,590),(700,630))
    d.node(70,630,650,90,"PrismaService / SQL parametrizado","Persistencia de módulos de negocio y auditoría","data")
    d.node(785,630,420,90,"Redis Service","Idempotencia, coordinación y caché","data")
    d.node(1220,630,410,90,"Outbox Worker + Invoice Consumer","Eventos de transacción / RabbitMQ")
    d.text((70,746,1620,794),"Dependencias resumidas: capa HTTP también dirige a Documents, Rules, Chaos/Health y Audit. Los módulos de negocio e IoT Bridge usan Prisma; ERP/SCM y AI Proxy usan Redis. Outbox persiste y publica AMQP. Ver Mermaid para cada conexión.",14,color=MUT)
    d.frame(40,850,1620,330,"B · CONTENEDOR IOT-INGESTION-SVC (OBJETIVO)","Todo el bloque requiere confirmar estructura real e integración de Auto 1",AMBER)
    for a,b in [(245,280),(455,490),(665,700),(875,910),(1085,1120)]:
        d.edge((a,980),(b,980),goal=True)
    d.edge((787,1026),(787,1084),(910,1084),goal=True)
    d.edge((577,1026),(577,1049),goal=True)
    d.edge((1255,1100),(1255,1040),(1030,1040),(1030,1026),goal=True)
    d.node(65,934,180,92,"EMQX","MQTT 5","objective")
    d.node(280,934,175,92,"Suscripción","Sesión persistente","objective")
    d.node(490,934,175,92,"Validación","Esquema / identidad","objective")
    d.node(700,934,175,92,"Deduplicación","message_id / replay","objective")
    d.node(910,934,175,92,"Reglas","Motor dinámico","objective")
    d.node(1120,934,485,92,"Adaptador Core","API interna: alertas, firma, cuarentena","objective")
    d.node(490,1049,175,80,"Dead-letter","Rechazos","objective")
    d.node(910,1049,175,80,"Persistencia","TimescaleDB iot","objective")
    d.node(1170,1100,260,62,"rules.updated","RabbitMQ","objective")
    d.text((70,1140,890,1170),"Mensajes válidos alimentan persistencia y reglas; los inválidos se registran como rechazos.",12,color=MUT)
    d.legend("Mapa de componentes; contratos y rutas en el documento adjunto")
    d.save("c4-03-components.png")

def deployment():
    d=Diagram(1650,1100,"Diagrama de despliegue | QA y objetivo Cloud","Radmin VPN para QA acordado · Infraestructura final con HTTPS y MQTTS aún por confirmar")
    d.frame(40,125,1570,405,"A · RED PRIVADA DE INTEGRACIÓN (QA)","Ambiente temporal del equipo, no sustituye la entrega HTTPS")
    d.frame(700,190,875,310,"PC ANFITRIÓN DE QA","Host/IP por confirmar")
    d.edge((310,278),(340,278))
    d.edge((615,278),(700,278))
    d.edge((310,419),(670,419),(670,410),(700,410),goal=True,label="Ruta Android por confirmar",labelxy=(392,390,195))
    d.edge((925,320),(965,320))
    d.edge((1165,320),(1205,320))
    d.edge((1065,365),(1065,395),(1260,395),goal=True)
    d.node(70,230,240,96,"PC QA Windows","Navegador · Playwright · k6","external")
    d.node(340,230,275,96,"Radmin VPN","Red privada de prueba","external")
    d.node(70,372,240,96,"Teléfono Android","APK de prueba","objective")
    d.node(725,275,200,90,"Web :3000","Next.js")
    d.node(965,275,200,90,"API :4000","NestJS /api/v1")
    d.node(1205,275,345,90,"Datos / mensajería","PostgreSQL · Redis · RabbitMQ","data")
    d.node(1260,382,290,90,"IoT / BI / IA / OTel","Integración en curso","objective")
    d.frame(40,558,1570,455,"B · OBJETIVO DE ENTREGA HTTPS (NO CONFIRMADO)","VPS o equivalente; proxy TLS y redes privadas")
    d.frame(560,630,1015,355,"HOST OBJETIVO · DOCKER COMPOSE","Publicar únicamente accesos autorizados")
    d.edge((300,735),(355,735),goal=True,label="HTTPS",labelxy=(300,704,55))
    d.edge((520,735),(580,735),goal=True)
    d.edge((437,782),(437,805),(850,805),(850,782),goal=True,label="API HTTPS / WS",labelxy=(600,786,130))
    d.edge((790,735),(830,735),goal=True)
    d.edge((1040,735),(1080,735),goal=True)
    d.edge((300,875),(580,875),goal=True,label="MQTTS / ACL",labelxy=(355,844,145))
    d.edge((790,875),(830,875),goal=True)
    d.edge((935,830),(935,780),goal=True)
    d.edge((1040,875),(1080,875),goal=True)
    d.edge((1310,782),(1310,828),goal=True)
    d.edge((1040,755),(1060,755),(1060,900),(1080,900),goal=True)
    d.node(65,688,235,94,"Web / Android","Acceso de gerencia y operadores","external")
    d.node(355,688,165,94,"Proxy TLS","443 / HTTPS","objective")
    d.node(65,828,235,94,"IoT / bio-01","Dispositivos físicos / simulados","objective")
    d.node(580,688,210,94,"Web","Next.js","objective")
    d.node(830,688,210,94,"API","NestJS · REST / WS","objective")
    d.node(1080,688,465,94,"Datos y mensajería","PG/TimescaleDB, Redis, RabbitMQ · red privada","objective")
    d.node(580,828,210,94,"EMQX","8883 / MQTTS","objective")
    d.node(830,828,210,94,"Ingesta IoT","Reglas y eventos","objective")
    d.node(1080,828,465,94,"BI / IA / Observabilidad","ETL, Metabase, proveedor IA, OTel, backups","objective")
    d.text((580,945,1545,972),"Volúmenes persistentes, controles de acceso, TLS, respaldo y restauración verificada.",13,color=MUT)
    d.legend("Puertos de desarrollo; URL, TLS y configuración final por confirmar")
    d.save("deployment-diagram.png")

if __name__ == "__main__":
    for diagram in (contexto, contenedores, componentes, deployment):
        diagram()
    print("4 exportaciones generadas.")
