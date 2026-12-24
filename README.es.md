<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/img/logo-escuro.svg">
    <img src="docs/img/logo-claro.svg" alt="agent-observatory" width="360">
  </picture>
</p>

<p align="center">
  <a href="README.md"><img src="docs/img/bandeira-en.svg" alt="Bandera de Estados Unidos" width="28" height="20"></a> <a href="README.md">English</a>
  &nbsp;&nbsp;
  <a href="README.pt-BR.md"><img src="docs/img/bandeira-pt.svg" alt="Bandera de Brasil" width="28" height="20"></a> <a href="README.pt-BR.md">Português</a>
  &nbsp;&nbsp;
  <img src="docs/img/bandeira-es.svg" alt="Bandera de España" width="28" height="20"> <strong>Español</strong>
</p>

<p align="center">
  <a href="#cómo-ejecutarlo">🚀 Ejecutar en tu ordenador</a><br>
  <a href="#conocer-las-pantallas">🔍 Conocer las pantallas</a><br>
  <a href="#preguntas">❓ Preguntas</a>
</p>

## Qué es

Un panel que se ejecuta en tu ordenador. Muestra qué hicieron tus agentes de código, cuánto tardaron y cuánto valdría ese uso en dólares.
Es para quien usa **Claude Code** o **Codex** y quiere seguir el trabajo sin abrir archivo por archivo.

![Cada columna es un estado de la tarea. Toca la imagen para ampliarla.](docs/img/quadro-es.png)

_Cada columna es un estado de la tarea. Toca la imagen para ampliarla._

## Qué necesitas

- 🔀 **Git** (para descargar el proyecto): `git --version`
- 🟢 **Node.js 22.13 o más nuevo** (para ejecutar el panel; la base de datos usa `node:sqlite`, que viene dentro de Node): `node --version`
- 📦 **npm** (para instalar las dependencias; viene con Node): `npm --version`
- 🤖 **Claude Code o Codex** (son las fuentes; sin sus sesiones, el panel se abre vacío): `claude --version` o `codex --version`
- 🎛️ **Orca** (opcional; tareas, tablero y relaciones entre agentes): `orca --help`
- 🐍 **python3** (opcional; solo para comprobar los números y para las pruebas): `python3 --version`

## Cómo ejecutarlo

Son seis pasos. Ejecuta un comando cada vez.

> [!WARNING]
> **Sistemas:** se ha usado en Linux (WSL2). Los comandos de `package.json` usan la sintaxis de shell de Linux y macOS. No se ha probado en macOS. En Windows, usa WSL; la terminal normal de Windows no entiende estos comandos.

### 1. Descargar 📦

```bash
git clone https://github.com/leonardochalhoub/agent-observatory.git
```

**✅ Qué debe aparecer**

```text
Cloning into 'agent-observatory'...
```

Al final, la terminal vuelve a la normalidad y existe la carpeta `agent-observatory`.

**🛠️ Si no aparece**

- `git: command not found`: instala Git.
- `already exists and is not an empty directory`: ya lo habías descargado. Entra en la carpeta o elige otro sitio.

### 2. Instalar 🔧

```bash
cd agent-observatory
npm ci
```

**✅ Qué debe aparecer**

Una línea que empieza por `added` y dice cuántos paquetes se instalaron. El número cambia de una versión a otra.

**🛠️ Si no aparece**

- `npm: command not found`: instala Node.js.
- Error de red: revisa tu conexión y vuelve a ejecutarlo.
- Aviso `EBADENGINE` o error de versión: actualiza Node a la 22.13 o una más nueva.

### 3. Indicar tus carpetas 📁

Las carpetas del archivo que viene con el proyecto ya son las predeterminadas de Claude Code y Codex. **En general no hace falta cambiar nada: puedes saltar este paso.** Si lo saltas, el panel también muestra los registros de su propia construcción (`factory/`) y, sin Orca, avisa de que no puede leerlo. Para evitar ambas cosas, copia el bloque entero, hasta el `EOF` del final:

```bash
cat >config/observatory.json \
  <<'EOF'
{
  "port": 4317,
  "claude_projects":
    "~/.claude/projects",
  "codex_roots": [
    "~/.codex/sessions",
    "~/.codex/archived_sessions"
  ],
  "factory_repos": [],
  "orca_bin": null,
  "orca_dados": null,
  "nascimentos": null,
  "default_project_filter": [],
  "timezone":
    "America/Sao_Paulo",
  "max_body_bytes": 32768,
  "billing_override": {}
}
EOF
```

Si prefieres, abre el archivo en tu editor. Si usas Orca, cambia `"orca_bin": null` por `"orca_bin": "orca"` y `"orca_dados": null` por `"orca_dados": "~/.orca"`.

**✅ Qué debe aparecer**

Nada: la terminal vuelve a la normalidad. Que no salga ningún mensaje es señal de que se guardó.

**🛠️ Si no aparece**

- `No such file or directory`: estás fuera de la carpeta del proyecto. Ejecuta `cd agent-observatory`.

Todos los campos admitidos (`~` quiere decir tu carpeta personal):

- `claude_projects`: sesiones de Claude Code. Predeterminado: `~/.claude/projects`. Si no existe: no se lee nada, sin error.
- `codex_roots`: lista de carpetas de sesiones de Codex. Predeterminado: `~/.codex/sessions` y `~/.codex/archived_sessions`. Si no existe: no se lee nada, sin error.
- `factory_repos`: lista de repositorios con registros de una factory (`factory/`, `cvg/`, `docs/adr/`). Admite `[]`. Predeterminado: una carpeta del autor. Escribe siempre el campo. Si no existe: la carpeta se ignora, sin error.
- `orca_bin`: comando de Orca. `null` lo desactiva. Predeterminado: `orca`. Si no existe: la lectura sigue. El panel avisa de que no puede leer Orca.
- `orca_dados`: carpeta de datos de Orca, usada solo para detectar cambios. `null` lo desactiva. Predeterminado: `~/.orca`. Si no existe: no hay aviso de cambios; Orca se vuelve a leer cada 10 segundos.
- `nascimentos`: archivo que dice qué agente creó a cuál. `null` lo desactiva. Predeterminado: `~/.local/state/fabrica/nascimentos.jsonl`. Si no existe: sigue sin él.
- `codex_state`: archivo de estado de Codex, usado solo por `npm run reconcile`. Predeterminado: desactivado. Si no existe: esa comparación no se hace.
- `default_project_filter`: se lee y se valida, pero **hoy nada en el panel lo usa**. Admite `[]`. Predeterminado: un filtro del autor.
- `port`: se valida, pero **no cambia el puerto**. Para eso usa `PORT`. Predeterminado: `4317`.
- `timezone`: zona horaria de las fechas. Solo admite `America/Sao_Paulo`. Predeterminado: `America/Sao_Paulo`. Si no existe: otro valor da error.
- `max_body_bytes`: tamaño máximo del texto guardado en cada registro. Predeterminado: `32768`.
- `billing_override`: dice si un proyecto se paga por uso (`"api"`) o por suscripción (`"subscription"`). Ej.: `{ "loja-aurora": "api" }`. Predeterminado: `{}`. Si no existe: un proyecto desconocido no cambia nada.

Aunque `factory_repos` esté vacío, el panel busca `factory/runs.jsonl` en los repositorios donde usaste Claude Code y, con Orca activado, en sus repositorios.

Para no tocar el archivo del proyecto, haz una copia y apunta a ella con `OBS_CONFIG=ruta/del/archivo.json` delante de los comandos.

### 4. Leer las fuentes 📥

```bash
npm run ingest
```

**✅ Qué debe aparecer**

Antes del resultado salen dos líneas que empiezan por `>`: es npm repitiendo el comando.

Salida real con carpetas que aún no tienen nada:

```text
arquivos: 0; linhas lidas: 0; registros novos: 0; ignoradas: 0
```

Quiere decir: archivos, líneas leídas, registros nuevos y líneas ignoradas.

Salida real con las sesiones inventadas que vienen con las pruebas:

```text
arquivos: 49; linhas lidas: 214; registros novos: 219; ignoradas: 2
```

Tus números serán otros. `ignoradas` son líneas que el panel no entendió; la pestaña Ingesta dice cuáles. Si lo ejecutas otra vez, solo lee lo nuevo.

**🛠️ Si no aparece**

| Mensaje | Causa y solución |
|---|---|
| `ENOENT: no such file or directory, open '...'` | No se encontró el archivo de configuración. Ejecuta dentro de la carpeta del proyecto o revisa `OBS_CONFIG` |
| `Expected double-quoted property name in JSON at position ...` | El JSON tiene un error, casi siempre una coma de más. Corrígelo |
| `configuração inválida em ...: factory_repos` (configuración no válida) | El campo citado al final tiene un tipo incorrecto. Mira la lista de arriba |
| `No such built-in module: node:sqlite` | Tu Node es antiguo. Actualízalo |
| Todo a cero | Las carpetas no tienen sesiones o la ruta está mal. Revisa `claude_projects` y `codex_roots` |

💡 **¿Quieres ver el panel lleno sin usar tus datos?** Genera las sesiones inventadas en una carpeta nueva y lee solo esas. En el paso 6, repite `OBS_CONFIG` y `OBS_DB` delante del comando.

```bash
npx tsx tests/fixtures/make.ts /tmp/loja-aurora
OBS_CONFIG=/tmp/loja-aurora/observatory.json OBS_DB=/tmp/loja-aurora/obs.db npm run ingest
```

### 5. Compilar 🧱

```bash
npm run build
```

**✅ Qué debe aparecer**

Entre otras líneas:

```text
▲ Next.js 16.5.1 (Turbopack)
  Creating an optimized production build ...
✓ Compiled successfully in 10.4s
```

El tiempo cambia. Es normal que aparezcan avisos por el medio (`warnings`, `deprecated`, `agentUpgrade`), y pueden ser muchos. Lo que cuenta es `Compiled successfully` y la lista de páginas al final.

**🛠️ Si no aparece**

- `next: not found`: vuelve al paso 2.
- Error de memoria o proceso terminado: cierra otros programas pesados y vuelve a ejecutarlo.

### 6. Abrir 🚀

```bash
npm run start
```

**✅ Qué debe aparecer**

```text
▲ Next.js 16.5.1
- Local:         http://127.0.0.1:4317
- Network:       http://127.0.0.1:4317
✓ Ready in 569ms
```

El tiempo cambia. Deja la terminal abierta y entra en `http://127.0.0.1:4317` en el navegador. Mientras el servidor está en marcha, sigue leyendo las fuentes solo.

La línea `Network` es la misma dirección, solo de este ordenador. El panel se abre en la semana actual. Si sale todo a cero, tus sesiones son anteriores: haz clic en **Mes** o **6 meses**.

**🛠️ Si no aparece**

| Qué pasó | Causa y solución |
|---|---|
| `Could not find a production build` | Falta el paso 5 |
| `Error: listen EADDRINUSE: address already in use 127.0.0.1:4317` | El puerto está ocupado. Usa otro (abajo) |
| La página muestra `acesso recusado` (acceso denegado) | Usa exactamente `127.0.0.1` o `localhost`, con el puerto correcto |

### Cambiar de puerto y parar 🔌

```bash
PORT=4318 npm run start
```

Después abre `http://127.0.0.1:4318`. Para pararlo, vuelve a la terminal del servidor y pulsa `Ctrl+C`.

Para desarrollar sin compilar existe `npm run dev`, en la misma dirección.

## Declarar tus factories 🏭

La pestaña Factories lee un archivo `factories.yaml`. Por defecto está en `~/fabrica/factories.yaml`; la variable `OBS_FACTORIES` apunta a otro sitio. Ejemplo de una tienda inventada:

```yaml
- id: loja-aurora
  nome: Loja Aurora
  resumo: Sitio web e inventario de la tienda.
  repos:
    - loja-aurora-site
    - loja-aurora-estoque
```

```bash
OBS_FACTORIES=~/factories.yaml npm run start
```

- `id`: letras minúsculas, números y guion. `nome` y `repos` son obligatorios. `resumo` es opcional.
- `repos` lleva el **nombre** del repositorio (el de la carpeta), no la ruta. Un repositorio solo puede ser de una factory.
- Sin el archivo, la pantalla avisa `Não encontrei o arquivo factories.yaml.` (no encontré el archivo) y todo queda en «Sem factory» (sin factory).

## Privacidad 🔒

- 👀 **Solo lectura.** Los archivos de las fuentes se abren para leer, nunca para modificarlos.
- 🏠 **Solo en tu ordenador.** El servidor escucha en `127.0.0.1`.
- 🙅 **Sin cuenta y sin telemetría.** Los comandos también desactivan la telemetría de Next.js.
- 💾 **Qué se guarda:** la base de datos `data/obs.db` (cámbiala con `OBS_DB`), que solo tu usuario puede leer. Guarda fragmentos de las conversaciones y de las herramientas, además de rutas de carpetas. `npm run reconcile` guarda `data/reconcile.json`.
- 🧽 **Limpieza antes de guardar:** las claves y tokens conocidos, contraseñas en URL o en campos `password`, claves privadas, CPF (documento fiscal de Brasil) y números de tarjeta se cambian por `[REDIGIDO:...]`.

La limpieza sigue patrones y **no es una garantía**. Un secreto con otro formato, un nombre o un correo pueden pasar. Trata la carpeta `data/` como sensible: no la envíes ni la subas al control de versiones.

### Antes de cualquier despliegue

⚠️ **No lo publiques tal como está.** No hay autenticación: quien llegue al puerto lee todo lo que muestra el panel. Escuchar en `127.0.0.1` y comprobar `Host` y `Origin` no identifica a quien está al otro lado. Publicarlo exige, como mínimo, autenticación, conexión cifrada y una revisión de lo que exponen los datos.

## Pruebas 🧪

| Comando | Qué demuestra | Qué necesita |
|---|---|---|
| `npm run typecheck` | Los tipos cuadran | `npm ci` |
| `npm test` | Cálculos, lectura y servidor | `npm ci`; una parte usa `python3` |
| `npm run e2e` | Las pantallas en un navegador de verdad | `npm run build` y el navegador de Playwright |
| `npm run reconcile` | Compara la base de datos con un segundo lector independiente | `npm run ingest` antes y `python3` |

Para instalar el navegador, una sola vez:

```bash
npx playwright install chromium
```

Si no se abre porque falta una biblioteca del sistema (como `libasound.so.2`), ejecuta `npx playwright install-deps chromium`.

Salida real de `npm run reconcile` con las sesiones inventadas:

```text
sessões: 43; divergências: 0; externas: 1 de 2; parciais ou sem dado: 0; relatório: /tmp/.../rep.json
```

Quiere decir: sesiones, diferencias, comparaciones externas, casos parciales o sin datos e informe. Si no hay diferencias entre los dos lectores, el comando termina bien. Esto no confirma los valores en dólares. `externas` son comparaciones con otros registros, que solo van al informe.

## Conocer las pantallas

### Qué responde cada pestaña

- 📊 **Panel** (incluye el tablero Kanban, que en pantalla se llama «Tablero de tareas»): ¿qué está pasando ahora y cómo fue el período?
- 🏭 **Factories**: ¿cuánto trabajó y gastó cada equipo de agentes?
- ⏰ **Desempeño**: ¿cada tarea tardó lo previsto? Si se pasó, ¿dónde y por qué?
- 📋 **Tareas**: ¿qué se pidió, en qué estado está y qué espera por ti?
- 🚀 **Ejecuciones**: ¿qué agentes se ejecutaron y quién llamó a quién?
- 🔍 **Traces**: ¿qué hizo el agente, paso a paso?
- 💰 **FinOps**: ¿cuánto valdría este uso, por modelo y por proyecto?
- 📥 **Ingesta**: ¿se leyeron los archivos? ¿Qué quedó fuera?

### Palabras que verás

| Palabra | Qué quiere decir |
|---|---|
| **Agente** | Un programa de IA que hace un trabajo por ti, como escribir código. |
| **Sesión** | Una conversación de un agente, desde que empieza hasta que termina. |
| **Factory** | Un equipo de agentes que trabaja en los mismos repositorios. |
| **Trace** | El registro, paso a paso, de lo que hizo el agente. |
| **Token** | El trozo de texto con el que se mide cuánto lee y escribe un modelo. |
| **Ingesta** | La lectura de los archivos para guardarlos en la base de datos del panel. |
| **Equivalente en API** | Lo que costaría ese uso si se pagara por la API. Es una estimación. |
| **Orca** | Un programa opcional donde se organizan las tareas y los agentes. |
| **SUPERVISOR / WORKER / JUEZ** | Quien decide el trabajo, quien lo hace y quien lo revisa. |

La pestaña Ingesta muestra los archivos leídos y las líneas que quedaron fuera. El aviso del Panel cuenta solo los archivos que no se pudieron leer o con un registro de uso no válido; las líneas ignoradas no entran.

Las tareas y el tablero dependen de Orca. Sin él, esas zonas se quedan sin tareas.

El panel cambia de idioma en la parte de arriba (português, español, English) y, en la primera visita, lo elige según el país de la zona horaria del ordenador donde se ejecuta. Hoy solo cambian de idioma la parte de arriba y el Panel (Dashboard); las demás pantallas siguen en portugués. Los mensajes de la terminal salen en portugués.

![Cada tarjeta es un agente, con modelo, estado y valor; las líneas muestran quién llamó a quién. Toca para ampliar.](docs/img/arquitetura-es.png)

_Cada tarjeta es un agente, con modelo, estado y valor; las líneas muestran quién llamó a quién. Toca para ampliar._

![Arriba, el valor del período; abajo, día por día. Toca para ampliar.](docs/img/finops-es.png)

_Arriba, el valor del período; abajo, día por día. Toca para ampliar._

FinOps muestra el valor estimado del período, cuánto vino de la suscripción y cuánto se pagó por uso, y el día a día. Más abajo, en la misma pantalla, está el reparto por modelo y por proyecto.

## De dónde sale cada número 📊

| Número | Fuente | Cálculo |
|---|---|---|
| **Equivalente en API** | Tokens de las sesiones y `config/prices.json` | Tokens de cada tipo por el precio del modelo en la fecha de la llamada, todo sumado |
| **Tareas completadas** | Orca | Tareas en la columna «Completada» en el período |
| **Agentes** | Sesiones leídas | Cuántos trabajaron en el período; cada sesión cuenta una vez |
| **Tiempo de los agentes** | Hora de inicio y de fin de las sesiones | Suma del tiempo de cada uno. Los que trabajaron a la vez cuentan por separado |
| **Aceptadas a la primera** | `factory/runs.jsonl` | Etapas aceptadas a la primera sobre el total de etapas del período |
| **Pela assinatura / Pago por uso** (por suscripción o por uso) | Lo que registra la sesión, o `billing_override` | Reparte el equivalente según la forma de pago |
| **Tiempo real** | Sesiones de los agentes e historial del ítem en Orca | Desde el inicio hasta la conclusión, sin contar la espera del dueño del proyecto |
| **Previsto, causas y lecciones** | `~/.local/share/factory/desempenho.jsonl` (la variable `FABRICA_DESEMPENHO_DIR` apunta a otra carpeta) | Tiempo previsto, causas anotadas y lecciones del registro local de la Factory |
| **Ingesta** | El propio lector | Archivos, líneas leídas y líneas ignoradas |

**Sin ese registro, la pestaña Desempeño avisa que no hay estimaciones.** Lo que no se registró aparece como «no registrado», nunca como cero.

**El dólar es una estimación.** Responde a «cuánto costaría si se pagara por la API, con los precios de la tabla». No es un cobro ni una factura, y puede ser muy distinto de lo que pagas en una suscripción.

Cuando falta algo, el panel lo dice en vez de mostrar cero. El Panel muestra estos textos en tu idioma; las demás pantallas, en portugués:

- `custo não calculado` (coste sin calcular) o `não calculado` (sin calcular): falta el precio del modelo o el recuento de tokens. En el Panel sale en español: `sin calcular`. Para un modelo nuevo, añade la línea en `config/prices.json`.
- `parcial (N sem dado)` (parcial, N sin datos): la suma dejó N llamadas fuera.
- `sem dado` (sin datos): la fuente no lo registró.

## Cómo funciona por dentro 🧩

```mermaid
flowchart TB
  F["Fuentes<br>Claude Code, Codex,<br>factory, Orca"] --> L["Lectura<br>y limpieza"]
  L --> B[("Base local<br>data/obs.db")]
  B --> S["Servidor<br>127.0.0.1"]
  S --> T["Pantallas<br>en el navegador"]
```

| Carpeta | Qué contiene |
|---|---|
| `config/` | Tu configuración y la tabla de precios |
| `scripts/` | Los comandos `ingest`, `reconcile` y `horas` |
| `src/server/` | Lectura de las fuentes, base de datos y cálculos |
| `src/app/` | Páginas y direcciones de la API |
| `src/components/` | Las pantallas |
| `src/i18n/` | Los textos en otros idiomas |
| `tests/` | Pruebas |
| `factory/` | Registros de la construcción del propio panel |

## Cómo se construyó este panel 🏗️

Lo construyó una factory de agentes: el SUPERVISOR decide qué hacer. Los WORKERS escriben el código. Una comprobación automática se ejecuta antes de que entre cada cambio.

**<!-- horas -->357,84<!-- /horas --> horas** de trabajo de los agentes, hasta la versión <!-- versao -->0.1.0<!-- /versao --> (<!-- data -->23/12/2026<!-- /data -->).

El cálculo: para cada agente de esta factory que hizo al menos una llamada a un modelo, el fin menos el inicio de su sesión; se suma todo. Los agentes que trabajaron a la vez cuentan cada uno, por eso el total supera las horas del reloj. La sesión cuenta entera, con sus esperas. La regla que decide si un agente es de esta factory es la misma de la pestaña Factories (primero vale la de quien lo llamó; si no la hay, la del repositorio). No son horas de personas. Se actualiza solo con cada versión nueva (`npm run horas`).

## Preguntas

- **¿El panel se abrió a cero? ¿Rompí algo?** No. Tus sesiones pueden ser de antes de la semana actual. Haz clic en **Mes** o **6 meses**.
- **La compilación mostró muchos avisos. ¿Es normal?** Sí. Avisos como `warnings` y `deprecated` son esperados. Lo que vale es `Compiled successfully`.
- **Apareció `EADDRINUSE`, puerto ocupado.** Usa otro puerto: `PORT=4318 npm run start`, y abre `http://127.0.0.1:4318`.
- **Un valor salió como `custo não calculado`.** Falta el precio de ese modelo. Añade la línea en `config/prices.json`.
