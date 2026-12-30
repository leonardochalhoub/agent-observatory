/** Na subida do servidor, espera a primeira varredura das factories e liga o banco e o vigia; fora do runtime nodejs, não faz nada. */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    // a primeira varredura das factories roda na linha à parte, e o servidor só liga depois dela
    await (await import("./server/descoberta")).prepara();
    (await import("./server/runtime")).runtime();
    // as análises de esperas das tarefas encerradas, na linha à parte
    (await import("./server/esperas-worker")).pedeEsperas();
  }
}
