"""Validación local de estructura; no prueba funcional ni esquema XSD.
Ejecutar: python team-docs-qa/qa/validar-documentacion.py
"""
from pathlib import Path
import re, struct, xml.etree.ElementTree as ET
from collections import defaultdict, deque
ROOT = Path(__file__).resolve().parents[1]
NS = {"b":"http://www.omg.org/spec/BPMN/20100524/MODEL",
      "di":"http://www.omg.org/spec/BPMN/20100524/DI",
      "dc":"http://www.omg.org/spec/DD/20100524/DC"}
errors = []
def require(condition, message):
    if not condition:
        errors.append(message)
def png(path):
    if not path.exists():
        errors.append("PNG inexistente: "+path.name); return
    data = path.read_bytes()
    require(data[:8] == b'\x89PNG\r\n\x1a\n' and data[12:16] == b'IHDR', f"{path.name}: cabecera PNG")
    if len(data) >= 24:
        w,h=struct.unpack(">II",data[16:24])
        require(w>=800 and h>=400, f"{path.name}: dimensiones insuficientes")
        print(f"PNG {path.name}: {w} x {h}")
def reachable(seed, adj):
    seen=set(seed); queue=deque(seed)
    while queue:
        for n in adj.get(queue.popleft(),[]):
            if n not in seen: seen.add(n); queue.append(n)
    return seen
def bpmn(path):
    root=ET.parse(path).getroot()
    ids=[x.get("id") for x in root.iter() if x.get("id")]
    require(len(ids)==len(set(ids)),path.name+": IDs duplicados")
    all_ids=set(ids)
    for elem in root.iter():
        for attr in ("sourceRef","targetRef","processRef","messageRef","bpmnElement","default"):
            ref=elem.get(attr)
            if ref: require(ref in all_ids,f"{path.name}: {attr} inválido {ref}")
        for tag in ("incoming","outgoing","flowNodeRef"):
            for obj in elem.findall("b:"+tag,NS):
                require(obj.text in all_ids,f"{path.name}: referencia inválida {obj.text}")
    process=root.find("b:process",NS)
    require(process is not None,path.name+": proceso ausente")
    if process is None:return
    def local(x): return x.tag.rsplit("}",1)[-1]
    none_starts = [x for x in process.findall("b:startEvent", NS) if not any(local(c).endswith("EventDefinition") or local(c)=="eventDefinitionRef" for c in x)]
    require(len(none_starts)<=1, path.name+": Bizagi permite un solo evento de inicio simple por proceso")
    nodes={x.get("id"):local(x) for x in process if x.get("id") and
           (local(x).endswith(("Task","Event","Gateway")) or local(x)=="task")}
    fwd=defaultdict(list); rev=defaultdict(list)
    flows=process.findall("b:sequenceFlow",NS)
    for f in flows:
        a,b=f.get("sourceRef"),f.get("targetRef")
        require(a in nodes and b in nodes,path.name+": extremo de secuencia inválido")
        fwd[a].append(b); rev[b].append(a)
    starts={n for n,t in nodes.items() if t=="startEvent"}; ends={n for n,t in nodes.items() if t=="endEvent"}
    require(bool(starts and ends),path.name+": faltan inicio/fin")
    require(set(nodes)<=reachable(starts,fwd),path.name+": nodos inalcanzables desde inicio")
    require(set(nodes)<=reachable(ends,rev),path.name+": rutas sin llegada posible a fin")
    shapes={x.get("bpmnElement"):x for x in root.findall(".//di:BPMNShape",NS)}
    edges={x.get("bpmnElement"):x for x in root.findall(".//di:BPMNEdge",NS)}
    require(set(nodes)<=shapes.keys(),path.name+": geometría de nodos ausente")
    require({f.get("id") for f in flows}<=edges.keys(),path.name+": geometría de flujo ausente")
    lanes=process.findall(".//b:lane",NS)
    assigned=[x.text for lane in lanes for x in lane.findall("b:flowNodeRef",NS)]
    require(set(nodes)==set(assigned) and len(assigned)==len(set(assigned)),path.name+": asignación a carriles incompleta/duplicada")
    print(f"BPMN {path.name}: {len(nodes)} nodos, {len(flows)} flujos, {len(lanes)} carriles")
    png(path.with_suffix(".png"))

for path in sorted((ROOT/"bpmn").glob("*.bpmn")): bpmn(path)
require(len(list((ROOT/"bpmn").glob("*.bpmn")))==4,"Se esperaban cuatro BPMN")
for name in ("c4-01-context.png","c4-02-containers.png","c4-03-components.png","deployment-diagram.png"):
    png(ROOT/"architecture"/name)
require(len(list((ROOT/"architecture"/"adr").glob("ADR-*.md")))==6,"Se esperaban seis ADR")
for path in [ROOT/"README.md",*sorted((ROOT/"manuals").glob("*.md")),*sorted((ROOT/"reports").glob("*.md"))]:
    for dest in re.findall(r"\]\(([^)]+)\)",path.read_text(encoding="utf-8")):
        if dest.startswith(("https:","http:","#")): continue
        require((path.parent/dest.split("#",1)[0]).exists(),f"{path.name}: enlace local roto {dest}")
if errors:
    print("\nINCIDENCIAS ESTÁTICAS:")
    for e in errors: print("- "+e)
    raise SystemExit(1)
print("\nESTRUCTURA DOCUMENTAL OK. No equivale a validación BPMN XSD, aceptación funcional ni revisión del modelador.")
