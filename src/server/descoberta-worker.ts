// A linha à parte da varredura das factories: o disco e o git são lidos aqui, e a lista volta por mensagem. O site segue livre.
import { parentPort, workerData } from "node:worker_threads";
import { varre } from "./descoberta";

const { raizes } = workerData as { raizes: string[] };
parentPort!.postMessage(varre(raizes));
