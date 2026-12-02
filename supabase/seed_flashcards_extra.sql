-- Generado a partir de https://github.com/TaniaFrieden/Distribuidos-1C2026/tree/main/flashcards
-- (usado con consentimiento de la autora). Complementa seed_flashcards.sql con las tarjetas
-- que ese archivo no tenía: Clases 1-7, Clase 21 e integradores resueltos (exam_flag = true).
-- Ejecutar en el SQL Editor de Supabase DESPUÉS de las migraciones y de seed_flashcards.sql.
-- Idempotente: no duplica tarjetas si se corre más de una vez (compara mazo + pregunta).

insert into public.decks (name) values
('Clase 1'),
('Clase 2'),
('Clase 3'),
('Clase 4'),
('Clase 5'),
('Clase 6'),
('Clase 7'),
('Clase 9'),
('Clase 10'),
('Clase 11'),
('Clase 13'),
('Clase 15'),
('Clase 17'),
('Clase 20'),
('Clase 21')
on conflict (name) do nothing;

insert into public.cards (id, deck, front, back, exam_flag, user_name, updated_at)
select gen_random_uuid()::text, v.deck, v.front, v.back, v.exam_flag, 'tania', now()
from (values
('Clase 1', '¿Por qué la Ley de Moore ya no garantiza mejoras de performance?', 'El número de transistores sigue creciendo, pero la frecuencia y el rendimiento por hilo se estancaron desde mediados de los 2000. Por eso la industria recurre a más núcleos (paralelismo) en vez de procesadores individuales más rápidos.', false),
('Clase 1', 'Nombrá las tres arquitecturas de ejemplo vistas en la clase.', 'Client-Server (servidor central atiende múltiples clientes), Peer-to-peer (todos los nodos tienen el mismo rol) y Heterogéneas (combinación de distintos tipos de nodos y roles).', false),
('Clase 1', 'Dale las tres definiciones clásicas de "Sistema Distribuido" y su autor.', '- Tanenbaum: "Colección de computadoras independientes que el usuario ve como un solo sistema coherente".
- Coulouris: "Sistema de computadoras interconectadas por una red que se comunican y coordinan sus acciones intercambiando mensajes".
- Lamport: "Aquel en el que el fallo de un computador que ni siquiera sabés que existe, puede dejar tu propio computador inutilizable".', false),
('Clase 1', '¿Cuáles son los parámetros de diseño de un sistema distribuido?', 'Transparencia, Acceso a recursos compartidos, Sistemas distribuidos abiertos (Interfaces, Interoperability, Portability), Escalabilidad, Tolerancia a fallos (Availability, Reliability, Safety, Maintainability).', false),
('Clase 1', 'Diferenciá Multi-threading, Multi-processing y Multi-computing.', '- Multi-threading: múltiples hilos comparten una misma memoria.
- Multi-processing: múltiples procesos, cada uno con su propia memoria, dentro de la misma máquina.
- Multi-computing: múltiples computadoras, cada una con su propia memoria, interconectadas — esto es lo propio de los sistemas distribuidos.', false),
('Clase 1', '¿Qué diferencia al Modelo de Estados del Modelo de Eventos para analizar sistemas distribuidos?', '- Modelo de Estados (interleaved model): cada proceso transita entre estados mediante transiciones.
- Modelo de Eventos (happened before): analiza la relación causal entre eventos de distintos procesos en el tiempo (ej. un evento en P1 provoca un evento en P2 vía un mensaje).', false),
('Clase 1', '¿Cuál es la diferencia clave entre Paralelismo y Concurrencia?', 'Paralelo: cada proceso accede a su propio recurso de forma simultánea e independiente. Concurrente: varios procesos compiten/comparten el acceso al mismo recurso a lo largo del tiempo.', false),
('Clase 1', 'Nombrá las topologías de comunicación vistas en la clase.', 'Bus, Star, Tree, Mesh, Sequential y Ring.', false),
('Clase 1', 'Dá dos ventajas de centralizar y dos ventajas de distribuir un sistema.', 'Centralizar: Control (lógica simple y eficiente) y Consistencia (políticas fuertes, monitoreo del estado global) — también Homogeneidad y Seguridad.
Distribuir: Disponibilidad (sigue funcionando ante fallos aislados) y Escalabilidad — también Reducción de latencia, Colaboración, Movilidad y Costo.', false),
('Clase 1', '¿Qué establece la Ley de Conway?', '"Cualquier organización que diseñe un sistema, inevitablemente producirá un diseño cuya estructura será una copia de la estructura de comunicación de la organización" (Conway, 1968). Corolario: diseñamos de acuerdo a lo que conocemos y a cómo trabajamos día a día.', false),
('Clase 1', '¿Qué es un Hypervisor y qué funciones cumple?', 'Es el Virtual Machine Monitor: administra las VMs, emula capacidades de hardware, administra recursos del Host OS hacia los Guest OS e implementa mecanismos de seguridad.', false),
('Clase 1', '¿En qué se diferencian las VMs (modelo Hosted) de los Containers?', 'En el modelo Hosted, cada aplicación necesita su propio Guest OS completo (más pesado). En Containers, las apps comparten el mismo Host OS (Linux) a través de un Container Engine, siendo mucho más livianos.', false),
('Clase 1', '¿En qué lenguaje está desarrollado Docker y en qué features del kernel de Linux se apoya?', 'Docker está desarrollado en Golang (primera versión estable en 2013). Se apoya en cgroups, namespaces y union mount del kernel de Linux.', false),
('Clase 1', '¿Qué namespaces de Linux usa Docker para aislar recursos?', 'NET (network stack), PID (procesos), MNT (mount), IPC (semáforos, shared memory) y USER (user/group ids).', false),
('Clase 1', 'Distinguí Dockerfile, Image, Container y Volume.', '- Dockerfile: secuencia de comandos que generan una Image (cada comando agrega un layer).
- Image: bloque estático construido a partir de un Dockerfile, reutilizable.
- Container: ejecución de comandos dentro de una Image; comparte el kernel con el Host OS y no provee persistencia por sí mismo.
- Volume: directorio compartido entre el Host OS y el container, necesario para dar persistencia.', false),
('Clase 1', '¿Qué es Docker Compose y cómo se configura?', 'Es una herramienta incorporada al cliente de Docker (desarrollada originalmente en Python) que administra múltiples containers, con DNS resolution y containers en la misma red por defecto. Se configura mediante archivos YAML.', false),
('Clase 2', 'Compará Multi-threading, Multi-processing y Multi-computing en cuanto a recursos compartidos y sincronización.', '- Multi-threading: comparten Heap, Data Segment, File Descriptors y Code Segment (read-only); se sincronizan con soporte del SO (pthread-mutex) o del runtime. Alto acoplamiento, escasa estabilidad, escalabilidad muy limitada.
- Multi-processing: comparten Code Segment (read-only) y File Descriptors abiertos pre-fork; se sincronizan con IPCs (signals, shared memory, sockets, pipes, semáforos, queues, locks). Más escalable y estable, sin tolerancia a fallos de HW/SO.
- Multi-computing: no comparten ningún recurso; se sincronizan con mensajes ad-hoc entre computadoras. Problemas de ancho de banda/latencia/pérdida de mensajes, pero alta escalabilidad y tolerancia a fallos.', false),
('Clase 2', '¿Qué diferencia a las Safety properties de las Liveness properties?', 'Safety: siempre verdaderas (invariantes) — "nada malo va a pasar" (ej. exclusión mutua, ausencia de deadlocks). Liveness: eventualmente verdaderas — "algo bueno va a pasar eventualmente" (ej. ausencia de starvation, fairness).', false),
('Clase 2', '¿Qué es el Busy-Waiting y cuál es su caso más simple?', 'Es un enfoque basado en algoritmos, responsable de la mayoría de los problemas de performance en sistemas concurrentes: el proceso queda consultando repetidamente una condición sin liberar el CPU. Su caso más simple es el Spin-lock (`while (flag);`).', false),
('Clase 2', 'Nombrá tres algoritmos clásicos de espera basados en algoritmos (sin abstracciones del SO).', 'Algoritmo de Dekker, Algoritmo de Lamport (del panadero) y Algoritmo de Peterson.', false),
('Clase 2', '¿Qué es CAS (Compare and Swap) y para qué se usa?', 'Es la operación atómica por excelencia para actualizar contenedores de forma segura en ambientes multithreading: compara el valor actual de un puntero contra un valor esperado (`old`) y, si coincide, lo reemplaza por `new`, devolviendo si el swap fue exitoso.', false),
('Clase 2', '¿Qué es un semáforo y cuál es el caso particular llamado Mutex?', 'Un semáforo es una variable entera usada para acceder a recursos compartidos, con operaciones signal (incrementa) y wait (decrementa). El Mutex es el caso particular con S = {0,1}, usado para acceder a secciones críticas.', false),
('Clase 2', '¿Qué es un Monitor y qué son las Condition Variables?', 'Un monitor encapsula variables compartidas y expone operaciones que pasan por mecanismos de sincronización internos, atendiendo una cola de pedidos. Las Condition Variables son un ejemplo práctico de monitor: requieren adquirir el mutex antes de operar, y ofrecen wait (bloquea hasta ser despertado) y notify/notify_all (despierta a uno o todos los procesos que esperan una condición).', false),
('Clase 2', '¿Qué hace una Barrera como mecanismo de sincronización?', 'Detiene a cada proceso/thread hasta que todos llegan a un mismo punto de sincronización (GO); recién ahí todos continúan en conjunto. Típico en escenarios donde N threads ejecutan M tareas por rondas.', false),
('Clase 2', '¿Qué es un Rendezvous y con qué abstracción se puede implementar?', 'Es sincronización mediante paso de mensajes (Message Passing) entre dos procesos que se "encuentran" en un punto determinado, como el pase de posta en una carrera de relevos. Se puede resolver con la abstracción BlockingQueue.', false),
('Clase 2', '¿Qué son los IPCs y cómo son vistos en Linux?', 'Son mecanismos provistos por el Sistema Operativo para la comunicación entre dos o más procesos. Su vida excede la del proceso (el usuario es responsable de crearlos/destruirlos, usualmente con procesos Launcher/Terminator) y suelen identificarse por nombre. En Linux, todos los IPCs son vistos como distintos tipos de archivos.', false),
('Clase 2', '¿Qué dos signals no se pueden handlear (excepción a la regla)?', 'SIGSTOP y SIGKILL.', false),
('Clase 2', '¿Cuándo se necesita usar un mutex sobre una Shared Memory?', 'Solo cuando dos procesos no pueden acceder a la memoria al mismo tiempo (ej. un shared counter); el tamaño de la shared memory se define al ser creada.', false),
('Clase 2', 'Diferenciá Shared lock y Exclusive lock en File Locks.', 'Shared lock (R): read-only lock, se permiten múltiples read locks simultáneos. Exclusive lock (W): RW lock, solo un exclusive lock a la vez por archivo.', false),
('Clase 2', '¿Cuál es la diferencia entre Unnamed Pipes y Named Pipes (FIFO)?', 'Unnamed Pipes: comunicación entre procesos padre e hijo, dejan de existir al finalizar el proceso. Named Pipes (FIFO): comunicación entre dos procesos cualesquiera, viven en el SO por lo que exceden la vida del proceso.', false),
('Clase 2', 'En las Message Queues de System V, ¿qué implica el campo mtype según su valor?', 'Identifica el tipo de mensaje. El sender debe enviar mensajes con mtype > 0. Un receptor con mtype = 0 recibe mensajes sin importar el mtype. Un receptor con mtype < 0 es un caso esotérico. Los mensajes leídos se remueven de la cola.', false),
('Clase 2', '¿Qué combinaciones de domain/type definen un socket UDP, un socket TCP y un Unix socket?', 'UDP: `AF_INET`/`AF_INET6` + `SOCK_DGRAM`. TCP: `AF_INET`/`AF_INET6` + `SOCK_STREAM`. Unix socket: `AF_UNIX`. También existe `SOCK_RAW` para acceso de bajo nivel.', false),
('Clase 2', 'En el problema Productor-Consumidor, ¿cuáles son las dos situaciones de bloqueo posibles?', 'El productor intenta agregar un paquete cuando el buffer está lleno, y el consumidor intenta extraer un paquete cuando el buffer está vacío. El acceso al buffer debe estar sincronizado, y una pregunta de diseño clave es si el buffer es acotado o infinito.', false),
('Clase 2', 'En Lectores-Escritores, ¿qué diferencia a la Prioridad Lectores de la Prioridad Escritores?', 'Prioridad Lectores: los escritores esperan a que los lectores liberen el recurso compartido. Prioridad Escritores: los lectores esperan a que los escritores liberen el recurso compartido.', false),
('Clase 2', '¿Cómo se relacionan las capas del modelo TCP/IP con las del modelo OSI?', 'La capa Application de TCP/IP engloba las capas Application + Presentation + Session de OSI. El resto son prácticamente equivalentes: Transport-Transport, Internet-Network, Network Access-(Data Link + Physical).', false),
('Clase 2', 'Comparación TCP vs UDP: orientación, garantías y complejidad del header.', 'TCP: orientado a conexión, asegura entrega y orden, header complejo (Sequence Number, Ack Number, Flags, Window, Checksum, Urgent Pointer, Options). UDP: orientado a datos, sin garantías (best effort), header simple (Length, Checksum).', false),
('Clase 2', 'Flujo típico de sockets TCP para Server y Client.', 'Server: `socket() → bind() → listen() → accept() → read()/write() → close()`. Client: `socket() → connect() → write()/read() → close()`.', false),
('Clase 2', '¿Qué diferencia a un mensaje Sincrónico de uno Asincrónico?', 'Sincrónico: el cliente queda bloqueado (Active) esperando la respuesta entre el Request y la Response. Asincrónico: el cliente queda libre (Idle) tras enviar el Request, y retoma actividad cuando llega la Response.', false),
('Clase 2', '¿Qué pasa con el Throughput y el Delay a medida que aumenta la carga de red?', 'Throughput: crece hasta un punto de congestión moderada; más allá de cierto punto entra en congestión severa y cae drásticamente. Delay: el promedio de todos los paquetes crece muy pronunciadamente con la carga, mientras que el de los paquetes efectivamente entregados crece más moderadamente y se estabiliza.', false),
('Clase 3', '¿Cuáles son los tres objetivos principales de paralelizar tareas?', 'Reducir el tiempo de cómputo de una tarea (latencia), incrementar la cantidad de tareas realizables en paralelo (throughput) y reducir la energía consumida al realizar todas las tareas.', false),
('Clase 3', '¿Qué es el "camino crítico" en paralelización?', 'Es la máxima longitud de tareas secuenciales a computar. Define el mejor rendimiento posible al realizar un conjunto de tareas, ya que ninguna paralelización puede ir más rápido que esa cadena de dependencias.', false),
('Clase 3', '¿Qué establece la Ley de Amdahl y de qué depende el Speedup máximo?', 'Establece que el esfuerzo en lograr altas tasas de procesamiento paralelo se desperdicia si no va acompañado de mejoras similares en la fracción secuencial. El Speedup máximo está acotado por la fracción de tiempo no paralelizable, asumiendo que la fracción paralelizable se distribuye uniformemente entre los procesadores.', false),
('Clase 3', '¿En qué se diferencia la Ley de Gustafson de la Ley de Amdahl?', 'Gustafson plantea que el Speedup debe medirse escalando el problema a la cantidad de procesadores, no fijando su tamaño. Si el problema crece, el Speedup aumenta ya sea porque la parte serial disminuye proporcionalmente o porque el paralelismo aumenta. A diferencia de Amdahl (tamaño de problema fijo), Gustafson asume que más cómputo disponible se usa para resolver problemas más grandes.', false),
('Clase 3', 'En el Modelo Work-Span, ¿qué representan Work (T₁) y Span (T∞)?', 'Work (T₁): tiempo total si el programa se ejecutara de forma completamente serial (un solo hilo). Span (T∞) o camino crítico: tiempo mínimo si se ejecutara con un número infinito de procesadores; representa la secuencia más larga de dependencias entre tareas.', false),
('Clase 3', '¿Cuáles son las hipótesis del Modelo Work-Span?', 'Paralelismo imperfecto (no todo el trabajo paralelizable se puede ejecutar al mismo tiempo), Greedy scheduling (proceso disponible ⇒ tarea ejecutada), tiempo de acceso a memoria despreciable y tiempo de comunicación entre procesos despreciable.', false),
('Clase 3', '¿Entre qué cotas se ubica el Speedup según el modelo Work-Span, y por qué el modelo de Amdahl sobreestima el Speedup?', 'El Speedup se acota entre T₁/(T₁/P + T∞) (cota inferior) y min(P, T₁/T∞) (cota superior). Amdahl sobreestima porque asume que la fracción paralelizable se distribuye perfectamente entre los P procesadores, sin considerar las dependencias reales del camino crítico que sí captura Work-Span.', false),
('Clase 3', 'Diferenciá Descomposición Funcional de Particionamiento de Datos como estrategias de particionamiento.', 'Descomposición Funcional: divide el problema en funciones independientes que se ejecutan en paralelo (ej. `f(data)`, `g(data)`, `h(data)` cada una en su propio proceso). Particionamiento de Datos: divide los datos de entrada entre procesos que ejecutan la misma función sobre distintos rangos (solo aplica si la función es particionable).', false),
('Clase 3', 'Nombrá los patrones de procesamiento vistos y qué hace cada uno.', '- Fork-Join: un proceso se divide (fork) en tareas paralelas que luego se sincronizan (join).
- Pack/Split: reorganización de datos filtrando o separando elementos según una condición.
- Pipeline: tareas encadenadas donde la salida de una etapa alimenta la siguiente, permitiendo solapamiento.
- Map: aplica la misma operación a cada elemento de un conjunto de datos en paralelo.
- Reduction: combina múltiples elementos en un único resultado de forma jerárquica/paralela.', false),
('Clase 3', '¿Qué clasifica la Taxonomía de Flynn y cuáles son sus cuatro categorías?', 'Clasifica sistemas según la cardinalidad de flujos de instrucciones (procesadores) y flujos de datos (memoria): SISD (single instruction, single data — un procesador sin paralelismo), SIMD (array processors, ej. GPU), MISD (poco usual: redundant computation, data-pipelines) y MIMD (múltiples instrucciones, múltiples datos).', false),
('Clase 3', 'Dentro de MIMD, ¿qué diferencia a Multiprocessors de Multicomputers?', 'Multiprocessors: comparten memoria y/o clock. Multicomputers: no comparten memoria ni clock, cada computadora tiene su propia memoria local, puede fallar independientemente y requiere comunicación por red (LAN, MAN, WAN).', false),
('Clase 3', 'Diferenciá Symmetric Multiprocessing de Asymmetric Multiprocessing.', 'Symmetric: todos los procesadores acceden por igual al bus compartido con la memoria y dispositivos de I/O. Asymmetric: existe una jerarquía/bridge entre procesadores, no todos tienen el mismo nivel de acceso directo a la memoria principal.', false),
('Clase 3', '¿Qué diferencia a UMA de NUMA?', 'UMA (Uniform Memory Access): el tiempo de acceso a memoria es idéntico para todos los procesadores, con ancho de banda compartido y performance balanceada para uso general. NUMA (Non Uniform Memory Access): cada CPU controla un bloque de memoria local (home agent), logrando mayor ancho de banda si se respeta el acceso a memoria local; ideado en SGI, presente en Linux kernel y MS Servers.', false),
('Clase 3', '¿Qué son los "Nombres" en un sistema distribuido y qué propiedad clave tienen respecto a las direcciones?', 'Permiten identificar unívocamente a una entidad dentro de un sistema, deben describirla, y la abstraen de las propiedades que la atan al sistema (lugar geográfico, direcciones de red). A diferencia de la dirección (que puede cambiar y ser reutilizada), el nombre en general no cambia.', false),
('Clase 3', '¿Qué es el Direccionamiento (Addressing)?', 'Es el mapeo entre un nombre y una dirección. La dirección de una entidad puede cambiar aunque el nombre se mantenga, y una misma dirección puede ser reutilizada por distintas entidades a lo largo del tiempo.', false),
('Clase 3', 'Dá tres ejemplos de mapeo nombre → dirección y su protocolo/mecanismo de resolución.', '- Domain Name → IP Address: resuelto mediante DNS.
- IP Address → Ethernet Address: resuelto mediante ARP (IPv4) o ND/Neighbor Discovery (IPv6).
- Service (nombre) → Instances (dirección): resuelto mediante Service Discovery (implementaciones: Zookeeper, Istio, Linkerd).', false),
('Clase 3', '¿Cómo se organiza jerárquicamente el DNS?', 'En zonas, desde el nivel raíz (Top Level `"."`) hacia dominios (`.com`, `.net`, `.edu`, `.org`, `.info`) y subdominios dentro de estos (ej. `.duke`, `.unc`, `.ncsu` dentro de `.edu`). Se puede explorar con el comando `dig fi.uba.ar. @8.8.8.8 +trace`.', false),
('Clase 3', '¿Cómo funciona el Service Discovery?', 'Las Service Instances se registran (Register) en el Service Registry. El Client consulta (Discover) al Service Registry para obtener una instancia disponible del servicio que necesita, resolviendo así el nombre del servicio a una dirección concreta.', false),
('Clase 4', '¿Qué diferencia a Layers de Tiers?', 'Layers son capas lógicas: agrupación de componentes y funcionalidades de un sistema. Tiers son capas físicas: describen la distribución física de componentes y funcionalidad de un sistema.', false),
('Clase 4', 'Diferenciá Capas Verticales de Capas Horizontales (transversales).', 'Verticales: se apilan secuencialmente (Layer N-1, N, N+1), cada una provee servicios a la de arriba y consume servicios de la de abajo. Horizontales o transversales: atraviesan a todas las demás capas (ej. Security, Audit).', false),
('Clase 4', '¿Qué diferencia a un Downcall de un Upcall entre capas?', 'Downcall: invocación de una capa superior hacia una inferior (con o sin respuesta), es el caso normal. Upcall: invocación de una capa inferior hacia una superior, es un caso excepcional.', false),
('Clase 4', 'Nombrá las capas concéntricas de la Onion/Clean Architecture, de adentro hacia afuera.', 'Entities (núcleo) → Use Cases → Interface Adapters (Controllers, Presenters, Gateways) → Frameworks & Drivers (Web, DB, Devices, External Interfaces, UI).', false),
('Clase 4', 'Diferenciá el deployment 2-Tier del 3-Tier.', '2-Tier: Client Tier → Database Tier. 3-Tier: Client Tier → Business Logic Tier → Database Tier, agregando una capa intermedia de lógica de negocio entre el cliente y la base de datos.', false),
('Clase 4', '¿Qué diferencia a las interfaces Inter-Aplicaciones de las Intra-Aplicaciones?', 'Inter-Aplicaciones: Application Programming Interfaces (APIs), ej. cliente por consola consultando un Web Server, o un servicio consultando a otro servicio. Intra-Aplicaciones: Facades, Mediators, Interfaces dentro de la misma aplicación, ej. una Layer consultando a otra, o un mensaje enviado a un objeto local.', false),
('Clase 4', 'Diferenciá contratos Orientados a entidades de los Orientados a procesos.', 'Orientados a entidades: buscan desacoplamiento entre sistemas, flexibilidad como objetivo, funcionalidad estándar (ej. `GET /page/title/{title}`). Orientados a procesos: componentes altamente acoplados, alta performance como objetivo, funcionalidad diversa (ej. `POST /transform/html/to/wikitext/{title}`).', false),
('Clase 4', 'Nombrá las cuatro categorías de Clasificación de Interfaces vistas.', 'Web APIs (SOAP, REST), Remote APIs (custom TCP/UDP, orientado a objetos como CORBA/JavaRMI, orientado a procedimientos como RPC/gRPC), Library-based/Frameworks (Java API, Android API) y OS related (POSIX, WinAPI).', false),
('Clase 4', '¿Qué es una PDU (Protocol Data Unit) y cómo se comunican las capas entre sí?', 'Cada capa de un nodo se comunica lógicamente con su par equivalente en el otro nodo, intercambiando su propia PDU, aunque físicamente los datos bajan y suben por la pila de capas locales (Application → Services → Core → Communication → Transport → Internet → Network Access).', false),
('Clase 4', '¿Cuáles son las tres estrategias posibles de encapsulación de PDUs entre capas?', 'Encapsulación exacta (cada capa agrega su propio header al payload de la capa superior), segmentación de paquetes y batching de paquetes.', false),
('Clase 4', 'Compará formato Binario vs Texto Plano en mensajes: performance, serialización e interacción.', 'Binario: alta performance (tamaño eficiente, compresión no siempre necesaria), serialización con autogeneración de código (Protobuf, Thrift, ASN.1), requiere cliente/decoder específico. Texto plano: baja performance (throughput bajo, compresión agrega overhead), serialización human-readable (JSON, XML), cliente único si se conoce el protocolo (ej. cURL), fácil de debuggear.', false),
('Clase 4', '¿Qué es el formato TLV (Type-Length-Value) y qué representa cada campo?', 'Es un esquema de codificación donde todos los parámetros siguen el formato Type-Length-Value: Type indica el tipo de dato/entidad (tamaño fijo), Length indica la longitud del value sin contar tipo y length (tamaño fijo), Value es el dato a enviar (tamaño variable, admite subtipos/estructuras compuestas).', false),
('Clase 4', 'Describí el flujo de mensajes del protocolo TFTP.', 'El cliente solicita un archivo con un Read/Write Packet (Opcode 1/2 + Filename + 0 + Mode + 0). El servidor responde con Data Packets (Opcode 3 + Block# + Data) que el cliente confirma con ACK Packets (Opcode 4 + Block#). El último bloque de datos con menos de 512 bytes (o 0 bytes) indica el fin de la transferencia.', false),
('Clase 4', 'En REST, ¿qué verbo HTTP corresponde a cada operación CRUD y su equivalente SQL?', 'Create → POST → INSERT. Read → GET → SELECT. Update → PUT → UPDATE. Delete → DELETE → DELETE.', false),
('Clase 4', 'Nombrá los principios de arquitectura RESTful.', 'Arquitectura cliente/servidor, Cacheability, Interface Uniforme (HATEOAS — Hypermedia As The Engine Of Application State), Statelessness (sin estado) y Layered system.', false),
('Clase 4', '¿Qué significan los status codes 201, 204, 304, 409 y 422?', '201 Created: POST exitoso, retorna el recurso creado. 204 No Content: éxito sin contenido adicional en el body. 304 Not Modified: el recurso no fue modificado desde el último request. 409 Conflict: ya existe un recurso en conflicto. 422 Unprocessable: la entidad no pudo ser procesada.', false),
('Clase 4', '¿Por qué "Identidad != Nombre" en RESTful, y qué define la identidad de una entidad?', 'El nombre puede cambiar, pero la identidad no. La URL define la identidad de la entidad, no un identificador interno arbitrario (ej. usar `"id": "/pet/12345"` en vez de `"id": "12345"`).', false),
('Clase 4', 'En Semantic Versioning (Major.Minor.Patch), ¿qué implica incrementar cada número?', 'Major: cambios incompatibles con la versión anterior. Minor: se agrega funcionalidad manteniendo retrocompatibilidad. Patch: correcciones que no afectan la interfaz.', false),
('Clase 4', '¿Cuáles son los tres tipos de versionado de API y cuál es el más recomendado?', 'Versionado explícito en URL (fácil de usar/testear, RESTful compliant), versionado vía HTTP Custom header (semánticamente incorrecto) y versionado vía HTTP Accept header (semánticamente correcto pero difícil de testear). El explícito en URL es el más recomendado por simplicidad y compliance con REST.', false),
('Clase 4', 'Diferenciá Format Versioning de Historical Versioning en Versionado de Objetos.', 'Format Versioning: la API brinda distintas representaciones de la misma entidad, cambiando su formato (ej. distintas versiones de la API, o filtrado de datos del objeto). Historical Versioning: la misma entidad tiene distintas versiones almacenadas a lo largo de su ciclo de vida (ej. `GET /api/pages/{id}/{rev}` en una Wiki).', false),
('Clase 5', '¿Qué diferencia a Unicast, Anycast, Multicast y Broadcast?', 'Uno a uno: Unicast (comunicación punto a punto), Anycast (solo uno en el grupo recibe el mensaje, ej. el nodo más cercano). Uno a muchos: Multicast (solo los que están en cierto conjunto reciben el mensaje), Broadcast (todos reciben el mensaje).', false),
('Clase 5', 'Nombrá las tres topologías de grupos de comunicación vistas.', 'Anillos (cada nodo conectado a sus dos vecinos formando un ciclo), Punto a Punto (todos los nodos conectados entre sí, malla completa) y Grupos Jerárquicos (estructura en árbol con niveles).', false),
('Clase 5', 'Diferenciá Difusión Descentralizada de Difusión Centralizada en una topología jerárquica.', 'Descentralizada: cada nodo retransmite el mensaje únicamente a sus hijos directos, propagándose nivel por nivel. Centralizada: el nodo raíz envía el mensaje directamente a todos los nodos del árbol.', false),
('Clase 5', '¿Qué implica la Atomicidad de mensajes en grupos de comunicación?', 'Los mensajes deben entregarse a todos o a ninguno de los destinatarios. Requiere ACKs de mensajes, demorar el delivery de los paquetes recibidos, y reintentos frente a caída de receptores, caída del coordinador, no recepción de mensajes o no recepción de ACKs.', false),
('Clase 5', 'Dá una definición de Middleware y qué provee a nivel lógico.', 'Es software de conectividad (capa entre el sistema operativo y las aplicaciones) que permite a múltiples procesos corriendo en una o varias máquinas interactuar entre sí a través de la red, proveyendo una vista única del sistema independientemente de la computadora física donde corra cada aplicación.', false),
('Clase 5', '¿Cuáles son los objetivos principales de un Middleware?', 'Transparencia (ocultar la distribución: Acceso, Ubicación, Migración, Replicación, Concurrencia, Fallos, Persistencia), Tolerancia a Fallos (Availability, Reliability, Durability, Safety, Maintainability), Acceso a recursos compartidos eficiente y controlado, Sistemas distribuidos abiertos (interoperabilidad, portabilidad) y Comunicación de grupos (broadcasting/multicasting).', false),
('Clase 5', 'Diferenciá un Middleware Centralizado de uno Distribuido a nivel físico.', 'Centralizado: existe un Middleware Host único (con módulos de Discovery, Orchestration, Security, Persistence) al que se conectan clientes y nodos. Distribuido: existen múltiples Servers, cada uno con su propio Middleware Agent, comunicados entre sí y accesibles por distintos clientes.', false),
('Clase 5', 'Nombrá las clasificaciones de Middlewares vistas y qué caracteriza a cada una.', '- Transactional Procedure: garantiza transaccionalidad de operaciones sobre datos, con políticas de reintentos y retención frente a caídas.
- Object Oriented: mensajes hacia objetos distribuidos que viven dentro del middleware, con esquema de marshalling.
- Procedure Oriented: el middleware funciona como servidor de funciones invocables, sin estado entre invocaciones.
- Message Oriented: sistema de mensajería entre aplicaciones, en modo Information Bus (por tópico) o modo Queue (destinatario definido).
- Reflective Middlewares: de configuración dinámica.', false),
('Clase 5', '¿Qué problemas de transparencia resuelven los MOMs (Message Oriented Middleware)?', 'Implementan la comunicación de grupo de forma transparente basándose en comunicar mensajes entre aplicaciones, resolviendo problemas de transparencia respecto de ubicación, fallos, performance y escalabilidad.', false),
('Clase 5', 'Diferenciá el modelo Bus de Información del modelo de Colas de Mensajes.', 'Bus: todos los participantes comparten un Message Bus único, suscribiéndose o publicando sobre ciertos tópicos. Colas: cada participante tiene su propia cola dedicada dentro del sistema de mensajería.', false),
('Clase 5', 'Compará el Modelo Sincrónico vs Asincrónico del MOM: pros y contras.', 'Sincrónico — Pros: se modela como conexión punto a punto, permite respuestas instantáneas. Contras: no permite implementar transparencia frente a errores. Asincrónico — Pros: se modela naturalmente con colas, soporta períodos de discontinuidad del transporte (sender/receiver no necesitan estar activos simultáneamente). Contras: es complejo recibir respuesta a pedidos (requiere colas de retorno en ambos sentidos).', false),
('Clase 5', '¿Qué diferencia a las operaciones put, get, poll y notify en un MOM?', 'put: publicación de un mensaje. get: espera hasta que un mensaje sea detectado, lo elimina de la cola y lo retorna (bloqueante). poll: revisa mensajes pendientes sin bloquear. notify: asocia un callback ejecutado por el MOM frente a la publicación de ciertos mensajes.', false),
('Clase 5', '¿Qué rol cumplen los Brokers en un MOM?', 'Proveen transparencia de localización tanto al Emisor como al Receptor, soportan lógica en el middleware para filtrar y modificar mensajes (Filtering, Routing), y brindan un punto de control y monitoreo.', false),
('Clase 5', 'Describí el flujo general de arquitectura de RabbitMQ.', 'Producers → Exchanges → Queues → Consumers, todo orquestado por el RabbitMQ broker. Las queues pueden ser nombradas, task queues o anónimas, con acknowledge automático por defecto y durabilidad que debe definirse tanto en la cola como en cada mensaje.', false),
('Clase 5', 'Nombrá los cuatro tipos de Exchange en RabbitMQ.', 'Fanout, Direct, Topic y Headers.', false),
('Clase 5', '¿Cómo funciona el patrón Publisher-Subscriber con Exchange Fanout?', 'El Publisher envía mensajes a un exchange de tipo fanout. Los Subscribers crean colas anónimas que se bindean al exchange para recibir mensajes. El exchange fanout hace broadcast de todos los mensajes recibidos a todas las colas conocidas, sin importar routing_key.', false),
('Clase 5', '¿Cómo funciona el patrón Routing con Exchange Direct?', 'El Productor envía mensajes a un exchange direct adosando un `routing_key`. El Consumidor hace binding al exchange con los routing_keys que desea recibir. El exchange direct redirige los mensajes con una routing_key específica únicamente a las colas bindeadas a esa misma key.', false),
('Clase 5', '¿Cómo funciona el patrón Topic con Exchange Topic y qué significan los wildcards `*` y `#`?', 'El Productor envía mensajes con un `routing_key` compuesto por palabras separadas por punto. El Consumidor hace binding con patrones. El exchange topic soporta búsqueda por patrones: `*` sustituye exactamente una palabra, `#` sustituye una o más palabras.', false),
('Clase 6', 'En el ejercicio del Web Crawler, ¿cuáles son los requerimientos funcionales principales?', 'Dada una URL, obtener el HTML y analizarlo; detectar nuevas URLs e identificar archivos multimedia, documentos y otras páginas Web; descargar los archivos multimedia (.jpg, .png, .mp3, .ogg, etc.) y documentos (.pdf, .odt, etc.); agendar el procesamiento de las nuevas páginas encontradas; y detener el análisis de nuevos links luego de N anidaciones.', false),
('Clase 6', '¿Cuáles son los requerimientos no funcionales del Web Crawler?', 'Las descargas y el análisis se deben ejecutar en paralelo, y se debe realizar un monitoreo constante en un archivo de texto con: cantidad de URLs analizadas, archivos descargados por extensión, y procesos en cada estado (Obteniendo HTML, Procesando HTML, Descargando recurso).', false),
('Clase 6', '¿Qué patrón de diseño conviene para modelar la naturaleza recursiva/arbórea del Web Crawler?', 'Un patrón tipo fork-join o productor-consumidor con una cola de URLs pendientes, limitando la profundidad con un contador de anidación (N), ya que cada página descubierta genera nuevas URLs a procesar.', false),
('Clase 6', '¿Por qué conviene desacoplar el análisis de HTML de la descarga de recursos en distintos tipos de workers?', 'Porque tienen naturaleza distinta: el análisis de HTML es CPU-bound (parsear y extraer links) mientras que la descarga de recursos es I/O-bound (red), por lo que conviene paralelizarlos con workers especializados para cada tarea.', false),
('Clase 6', '¿Qué mecanismo se necesita para el monitoreo constante del Web Crawler sin frenar el pipeline?', 'Algún mecanismo de sincronización para actualizar contadores compartidos, ya sea semáforos/mutex sobre el archivo de métricas o un proceso dedicado que centralice las métricas, evitando frenar el pipeline de procesamiento.', false),
('Clase 6', 'En el ejercicio del Shopping Cart, ¿cuáles son los requerimientos funcionales principales?', 'Aceptar pedidos de compra (con usuario, tipo de producto y cantidad), mantener el stock por tipo de producto, aceptar modificaciones de stock (administradores), consultas del estado de pedidos (compradores) y notificación de entrega (empleados). Controlar el estado de cada pedido: Recibido, Aceptado, Rechazado, Entregado.', false),
('Clase 6', '¿Cuáles son los requerimientos no funcionales del Shopping Cart?', 'Catálogo de productos reducido (10 aprox.) pero gran volumen de pedidos; todo pedido debe almacenarse como entrada de Log ordenada para auditoría; los pedidos son aceptados o rechazados en su totalidad (atomicidad); la aplicación debe soportar gran cantidad de usuarios concurrentes; y el monitoreo de los flujos de información es clave para la performance.', false),
('Clase 6', 'En el Shopping Cart, ¿por qué el stock por producto es el principal punto de contención y qué se sugiere para resolverlo?', 'Porque hay pocos productos (bajo número) pero alta concurrencia de pedidos compitiendo por ellos. Conviene usar mecanismos de sincronización finos, como un lock o actor por producto, en vez de un lock global, para no serializar todo el sistema.', false),
('Clase 6', '¿Qué implica la atomicidad del pedido en el Shopping Cart y qué riesgo evita?', 'Implica validar y reservar el stock de todos los ítems del pedido como una operación conjunta (similar a una transacción), aceptando o rechazando el pedido en su totalidad. Esto evita condiciones de carrera entre pedidos concurrentes que compiten por el mismo stock.', false),
('Clase 6', '¿Qué implica el requerimiento de Log ordenado para auditoría en el Shopping Cart?', 'Que las escrituras de eventos de pedidos deben mantener un orden consistente aún con múltiples procesos/threads escribiendo de forma concurrente, siendo candidato un proceso centralizado de logging o una cola FIFO.', false),
('Clase 6', 'Los tres roles del Shopping Cart (compradores, administradores, empleados) interactúan con el mismo estado compartido. ¿Cómo conviene diseñar las interfaces de entrada?', 'Conviene diseñar interfaces/colas separadas por tipo de operación (compra, modificación de stock, consulta, notificación de entrega) que confluyan en el mismo núcleo de sincronización del stock y los pedidos.', false),
('Clase 7', '¿Cómo funciona el protocolo Request-Reply por defecto y cómo se implementan los ACKs?', 'Es sincrónico (bloqueante) por defecto: el cliente envía un Request Message, el servidor lo recibe, procesa el mensaje y envía un Reply; el cliente queda bloqueado hasta recibir el Reply. Los ACKs son triviales, ya que el propio Reply message funciona como ACK.', false),
('Clase 7', '¿Cómo se implementa una operación asincrónica usando Request-Reply?', 'Se necesitan 2 Request-Reply sincrónicos: 1° el cliente envía la acción a realizar, el servidor la encola y responde inmediatamente con un ACK sin esperar a que termine de procesarse; 2° el cliente pregunta el estado de la operación en otro momento, y el servidor obtiene y envía el estado actual.', false),
('Clase 7', '¿Qué campos suelen ser obligatorios en la estructura de mensajes de Request-Reply?', 'messageID (0 = Request, 1 = Reply), requestID (identifica unívocamente al mensaje, auto-incremental o UUID), operationID (identifica la acción/operación a realizar) y args (atributos asociados a la acción/operación).', false),
('Clase 7', 'En Request-Reply, ¿qué estrategia de tolerancia a fallos se usa para decidir cuánto esperar por un Reply?', 'Timeouts con reintentos (retries), usando algoritmos de Backoff + Jitter (por ejemplo, la estrategia de la API de Amazon).', false),
('Clase 7', 'Compará las tres estrategias frente a la pérdida de un Request o Reply: Sin control, Re-ejecución y Retransmisión.', 'Sin control: no hay retry ni filtro de duplicados, el mensaje recibido es "Maybe". Re-ejecución: hay retry pero no filtro de duplicados, garantiza "At Least Once". Retransmisión: hay retry y filtro de duplicados, garantiza "Exactly Once".', false),
('Clase 7', 'Diferenciá el modelo Producer-Consumer del modelo Publisher-Subscriber.', 'Producer-Consumer: comunicación por tareas; los Producers generan información como materia prima para procesamiento posterior, y los Consumers esperan esa información para procesarla. Publisher-Subscriber: comunicación por eventos; los Publishers generan elementos de interés y los Subscribers esperan eventos de su interés para efectuar una acción.', false),
('Clase 7', '¿Qué dos arquitecturas posibles existen para Publisher-Subscriber y en qué se diferencian?', 'Basada en tópicos: publicación y suscripción indicando el tipo de evento, tópico o tag. Basada en Canales: publicaciones y suscripciones orientadas a canales específicos.', false),
('Clase 7', 'Al implementar Publisher-Subscriber con MOMs, ¿cómo se diferencian el modelo Bus y el modelo de Colas?', 'Bus (basado en topics): todos los participantes comparten un Message Bus único, publicando (V) o suscribiéndose (S) a ciertos tópicos. Colas (basado en canales): cada participante tiene su propia cola dedicada (q1, q2, q3) dentro del sistema de mensajería.', false),
('Clase 7', '¿Qué es el patrón Pipelines and Filters y en qué está inspirado?', 'Los datos de entrada forman un flujo donde distintos filters (o processors) se conectan entre sí para procesarlos de manera secuencial. Está inspirado en patrones de procesamiento de señales, muy utilizado en entornos Unix (ej. `cat in | grep pattern | sort | uniq > out`).', false),
('Clase 7', 'Diferenciá los modelos de procesamiento Worker por Filter y Worker por Item en un pipeline.', 'Worker por Filter: se asigna una unidad de procesamiento a cada etapa del pipeline, que recibe items, los procesa y los envía a la próxima etapa. Worker por Item: se asigna una unidad de procesamiento a cada item, que lo acompaña hasta el final del pipeline aplicándole los filters paso a paso.', false),
('Clase 7', '¿Qué diferencia a una etapa Paralela de una etapa Secuencial dentro de un pipeline?', 'Paralela: cada item a procesar es independiente de los anteriores y posteriores, por lo que admite paralelismo. Secuencial: no puede procesar más de un item a la vez, y una vez procesados los puede retornar ordenados o desordenados.', false),
('Clase 7', '¿Cuáles son las dos ventajas principales de los Pipelines?', 'Algoritmos Online: permiten iniciar el procesamiento antes de que estén disponibles todos los datos. Información Infinita: permiten trabajar con flujos ilimitados de información con cantidades constantes de memoria, gracias al procesamiento encadenado con un buffer mínimo.', false),
('Clase 7', '¿Qué es un DAG (Direct Acyclic Graph) y qué representan sus nodos y aristas?', 'Es un modelo de instrucciones mediante un grafo de flujo de datos donde los nodos indican tareas y las aristas el flujo de información. Es acíclico: para todo nodo, no existe un camino que inicie y termine en él. Permite calcular el trabajo total de una secuencia de tareas y el camino crítico.', false),
('Clase 7', '¿Cuáles son las ventajas de modelar con DAGs?', 'Es una representación natural para dataflows, la carga de procesamiento se puede paralelizar (ej. procesar A, B, C, E en un proceso P0 mientras D se procesa en paralelo en P1), y admite Lazy Loading de las operaciones, procesando solo los nodos requeridos por dependencias.', false),
('Clase 7', '¿Qué relación hay entre los DAGs y la detección de deadlocks?', 'Los DAGs también se usan para modelar dependencias entre procesos, donde las dependencias implican posibilidad de bloqueo frente al pedido de un recurso de un proceso a otro. Si el grafo de espera (wait-for) es cíclico, existe posibilidad de deadlock; esto sirve para detectar y recuperar sistemas frente a deadlocks.', false),
('Clase 7', '¿Qué es ZeroMQ y qué lo diferencia de un MOM tradicional con broker?', 'ZeroMQ describe sus sockets como una evolución "sobrecargada" de un socket TCP convencional ("sockets on steroids"), agregando funcionalidades de alto nivel para mensajería distribuida. Es altamente performante y útil para crear brokerless middlewares (sin un broker central); la serialización queda a cargo del usuario.', false),
('Clase 7', 'Nombrá los tipos de conexiones que soporta ZeroMQ y para qué escenario sirve cada uno.', 'TCP: Multicomputing, Unicast (Point to Point). IPC: Multiprocessing, comunicación a través de Unix sockets. Inproc: Multithreading, queue entre threads. Otras: Multicast a través del protocolo PGM.', false),
('Clase 7', '¿Cómo funciona el patrón Request-Reply en ZeroMQ (sockets REQ/REP) y qué particularidades tiene respecto al modelo Cliente-Servidor convencional?', 'No posee primitiva accept: la primitiva bind funciona como bind + accept. La primitiva send es no bloqueante. El cliente no necesita esperar a que el servidor esté corriendo para enviar mensajes. Por debajo usa I/O threads (1 thread por GB/s de entrada o salida) y buffering.', false),
('Clase 7', '¿Cómo funciona el patrón Producer-Consumer (Push-Pull) en ZeroMQ?', 'Comunica tareas de un productor a un consumidor usando los sockets PUSH/PULL para marcar el rol de cada extremo. Admite múltiples consumidores y/o múltiples productores, garantizando fairness en la entrega de mensajes mediante round robin.', false),
('Clase 7', '¿Cómo funciona el patrón Publisher-Subscriber en ZeroMQ y qué patrón se usa para múltiples publishers?', 'Un socket ZMQ PUB publica mensajes con el message pattern `id field1 field2 ...fieldN`. N sockets ZMQ SUB se registran a los eventos que desean recibir, suscribiéndose al ID del evento (la suscripción puede cancelarse en cualquier momento), y el mensaje se envía a todos los suscriptos a ese evento. Para múltiples publishers se utiliza el patrón XPUB-XSUB.', false),
('Clase 7', '¿Cómo se arma un patrón Pipeline (Push-Pull) en ZeroMQ y qué combinaciones admite?', 'Es un chaining de Producer-Consumer: un Ventilator (PUSH) distribuye tareas a Workers (PULL/PUSH) que envían resultados a un Sink (PULL), consumiendo los mensajes de forma equitativa (fairness). Admite combinaciones de 1 PUSH → N PULL, o N PUSH → 1 PULL.', false),
('Clase 7', '¿Qué rol cumplen los sockets ROUTER y DEALER en el patrón Router-Dealer (Broker) de ZeroMQ?', 'ROUTER: agrega al mensaje recibido un ID de destinatario. DEALER: rutea los mensajes de forma justa (fair), propagando el ID de origen del mensaje. Ambos permiten recibir mensajes de múltiples sockets a la vez y son asincrónicos (se necesita Poll para recibir mensajes). Este patrón permite construir un broker intermedio entre múltiples clientes (REQ) y múltiples servicios (REP).', false),
('Clase 21', '¿Qué define a un Sistema de Tiempo Real (RT) y cuándo se considera correcto?', 'Son sistemas cuya evolución se especifica en términos de requerimientos temporales requeridos por el entorno. La correctitud del sistema depende de que entregue respuestas correctas y en el tiempo correcto. Un sistema es RT si tiene al menos un servicio RT.', false),
('Clase 21', 'Diferenciá Hard RT de Soft RT.', 'Hard RT: se debe evitar todo fallo relacionado con el tiempo de delivery; perder un deadline es un fallo total (ej. marcapasos). Soft RT: los fallos relacionados con el tiempo de delivery pueden ser admitidos ocasionalmente (con cierta frecuencia documentada); la utilidad de un resultado disminuye tras el deadline (ej. aeronaves).', false),
('Clase 21', '¿Por qué se dice que "RT implica previsibilidad, no performance"?', 'Porque un sistema veloz pero sin previsibilidad no es RT, mientras que un sistema previsible con tiempos característicos lentos sí lo es. Lo importante es hacer un correcto scheduling para que se cumplan los deadlines previstos por diseño, no la velocidad en sí.', false),
('Clase 21', '¿Por qué TCP/IP no es adecuado para comunicación en sistemas RT, y qué alternativas existen?', 'RT requiere comunicación fiable y sincrónica con deadlines bien definidos, algo que TCP/IP no permite asegurar. Alternativas: Comunicación Serial (permite control sobre estos aspectos, ej. Profibus) y Ethernet usado en capa física evitando no-determinismos de protocolos superiores, con switching determinístico para colisiones (ej. Profinet).', false),
('Clase 21', 'Dá un ejemplo de estrategia de Fault Tolerance en Soft RT y en Hard RT.', 'Soft RT (ej. sistemas web de gran escala): el 99% de los requests deben responderse en 2 seg, el 1% restante en 10 seg, admitiendo 1 outlier cada 1M de requests. Hard RT (ej. misión crítica): el 100% de los requests debe resolverse en 1 seg; frente a errores se asume un fallo catastrófico y se recomienda hard reset, siendo muy importante revisar el factor de Maintainability.', false),
('Clase 21', 'Diferenciá los paradigmas de trabajo Event-Triggered y Time-Triggered.', 'Event-Triggered: el servidor procesa cada evento a medida que el cliente lo envía, respondiendo de forma asincrónica según llegan los requests. Time-Triggered: el procesamiento ocurre en instantes de tiempo predefinidos (slots fijos), independientemente de cuándo llega cada evento.', false),
('Clase 21', 'Definí: Control, Proceso, Variable controlada, Variable manipulada, Perturbación, Planta, Controlador y Actuador.', 'Control: capacidad de actuar para garantizar el comportamiento de un suceso. Proceso: toda sucesión de operaciones que se desea controlar. Variable controlada: cantidad o condición que se mide o controla (salida del sistema). Variable manipulada: cantidad o condición que se modifica para afectar la variable controlada. Perturbación: señal que afecta negativamente la salida del sistema. Planta: cualquier sistema físico que se desea controlar. Controlador: sistema que determina la actuación para conseguir el objetivo del proceso. Actuador: elemento físico de la planta que opera sobre el proceso frente a señales del controlador.', false),
('Clase 21', '¿Cuál es la diferencia entre control a lazo abierto y control a lazo cerrado (feedback)?', 'En lazo abierto, la salida del sistema no afecta la acción de control: el Controlador genera una Entrada hacia la Planta sin recibir información de la Salida. En lazo cerrado (feedback), se utiliza información sobre el estado del sistema (la Salida, realimentada) comparándola contra la Referencia para generar una señal de Error que alimenta al Controlador, llevando la salida a los valores deseados.', false),
('Clase 21', '¿Qué dos fallas causaron los reinicios continuos del Mars Pathfinder?', 'Un Watchdog que reiniciaba el sistema al perderse el deadline de una tarea crítica, y una Inversión de prioridades: una tarea de alta prioridad era bloqueada indirectamente por una tarea de baja prioridad que retenía un lock, mientras era constantemente desalojada por tareas de prioridad intermedia.', false),
('Clase 21', '¿Qué dos causas de software provocaron las sobredosis de radiación del Therac-25?', 'Race Conditions: la interfaz de usuario mostraba un modo erróneo al operador durante el bootstrapping del magnetrón. Overflow: se usaba 1 byte para el contador de errores detectados, que hacía overflow a 0 al detectar 256 chequeos fallidos. Las fallas ya existían en el equipo anterior (Therac-20) pero se manifestaron al eliminar controles por hardware y confiar solo en el software.', false),
('Clase 21', '¿Qué dos fallos provocaron la explosión del Ariane 5 en su despegue de 1996?', 'Cast Overflow: el algoritmo de navegación (heredado del Ariane 4 sin testing adecuado) asumía la posibilidad de castear valores de 64 bits a variables de 16 bits sin chequear overflow. Error in Redundant Systems: los sistemas redundantes reprodujeron exactamente las mismas condiciones, por lo que ambos fallaron de la misma manera y la redundancia no evitó el desastre.', false),
('Clase 21', '¿Qué ocurrió en el caso Mt. Gox y por qué se lo clasifica como un caso Non-RT?', 'En 2011 un glitch en el software de generación de transacciones de Bitcoin introdujo un hash erróneo de la dirección del receptor. Las transacciones de Bitcoin pueden ser incobrables (unredeemable) por definición y no había mecanismo para detectar este tipo de errores, por lo que cerca de 2.500 bitcoins quedaron en transacciones incobrables hasta detectarse el error. Se lo clasifica como Non-RT porque la falla no está relacionada con el cumplimiento de deadlines temporales, sino con la falta de validación/detección de errores en el sistema.', false),
('Clase 2', 'Implementando un protocolo de health-check de servidor a clientes mediante sockets, ¿qué condiciones deberían cumplirse para que sea más conveniente utilizar UDP frente a TCP?', '- Se necesita una lógica de reintentos cada cierto tiempo, en caso de no recibir una respuesta, para asegurar que los mensajes llegan efectivamente.
- Alcanza con esperar una respuesta del cliente que indique que está vivo (no se necesita transferir grandes volúmenes de datos ni garantizar orden).
- No es necesario mantener una conexión abierta estable entre cliente y servidor.

(Fuente: Integrador 20240716, Ej. 1)', true),
('Clase 2', 'Utilizando blocking-queues, ¿cómo implementarías una barrera para que 3 procesos "workers" se sincronicen en cierto punto de un algoritmo?', '1. Se crea una blocking queue con capacidad igual al número total de procesos (3 en este caso).
2. Cuando un proceso llega al punto de sincronización, inserta un token en la cola (`put()`) y luego intenta remover un elemento (`take()`). Si la capacidad máxima de la queue aún no fue alcanzada (hay procesos que todavía no insertaron su token), el proceso queda bloqueado al hacer `take()`.
3. Cuando el último proceso llega al punto de sincronización e inserta su token, se alcanza la capacidad máxima de la queue. Esto desbloquea a todos los procesos que estaban esperando en `take()`, y el algoritmo avanza.

(Fuente: Integrador 20240716, Ej. 8 — variante de "barrera" implementada concretamente con blocking queues, distinta del enfoque conceptual con Condition Variables ya cubierto en Clase 02)', true),
('Clase 5', '¿Qué estrategias puede implementar un MOM para garantizar tolerancia a fallos?', '- ACK de mensajes para asegurar su entrega.
- Replicación de colas.
- Durabilidad de colas: en lugar de que los mensajes solo existan en memoria, se bajan a disco ante posibles caídas.

Ejemplo: RabbitMQ para la comunicación entre workers en un sistema distribuido.

(Fuente: Integrador 20220802, Ej. 3)', true),
('Clase 5', 'Asumiendo un equipo de hasta 10 agentes de atención al cliente en una empresa telefónica, ¿cómo implementarías un middleware distribuido que permita a los agentes llamar al siguiente número en fila? ¿Dónde almacenarías la información del último número llamado?', 'El middleware recibe requests vía sockets. Internamente tiene un load balancer que distribuye los pedidos entre las 10 colas asociadas a cada agente del sistema, con el objetivo de que ninguna cola se sature y el trabajo se distribuya de forma uniforme. El último número llamado podría guardarse en el propio middleware, para llevar un registro de la cantidad de requests recibidas/procesadas.

(Fuente: Integradores 20240716 y 20241219, Ej. 4)', true),
('Clase 7', 'Utilizando una arquitectura Publisher-Subscriber, ¿cómo calcularías la suma de todos los enteros de un vector de tamaño N, optimizando el uso de P procesos disponibles?', 'El Publisher lee números del arreglo compartido y los publica a una cola. Cada Consumer (hasta P) consume de a 2 elementos de la cola, los suma, y agrega el resultado parcial de vuelta al arreglo compartido. El Publisher repite el ciclo mientras haya más de un número en el arreglo; cuando queda un único número, ese es el resultado total y se devuelve.

Ejemplo con `[1,2,3,4,5,6,7,8]`:
- Ronda 1: se publican pares `(1,2)→3`, `(3,4)→7`, `(5,6)→11`, `(7,8)→15` → arreglo `[3,7,11,15]`.
- Ronda 2: `(3,7)→10`... hasta reducir a un único valor con la suma total, que el Publisher lee y devuelve.

(Fuente: Integrador 20220802, Ej. 8 — diagrama de secuencia/actividades con Publisher leyendo y Consumers sumando de a pares)', true),
('Clase 9', 'Con pseudocódigo, ¿cómo extraerías $31000 de una cuenta bancaria (CA-1234) y los acreditarías en otra (CA-S673), asumiendo la existencia de una plataforma de Distributed Objects? ¿Cómo sería el gráfico de la arquitectura?', '```go
srv = getBankService()
account1 = srv.getAccount(CA-1234)

extracted, err = account1.Extract(31000)
if (err != nil) {
  throw("No hay suficiente dinero en la cuenta de origen")
}

account2 = srv.getAccount(CA-S673)

success = account2.SendMoney(extracted)
if (!success) {
  account1.SendMoney(extracted)
  throw("No se pudo realizar el depósito en la cuenta de destino")
}
```

Arquitectura: un Cliente local invoca `getAccount(string)`, `account.Extract(int)` y `account.SendMoney(Money)` sobre objetos remotos `Account` y `Money`, expuestos por un Dispatcher dentro del servidor remoto (patrón típico de Distributed Objects ya visto para RMI/CORBA, aplicado acá a un caso concreto de transferencia bancaria con rollback ante fallo del depósito).

(Fuente: Integrador 20230725, Ej. 8)', true),
('Clase 10', 'Utilizando map-reduce para distribuir la carga, ¿cómo procesarías eventos de log de una aplicación Web (tuplas `email, url_navegada, fecha`) para calcular (a) la cantidad de navegaciones detectadas por día de semana y (b) el listado de emails con más de 10 navegaciones registradas?', '```
# a) Navegaciones por día de la semana
def map(list values):
    # value -> (email, url_navegada, fecha)
    for v in values:
        day = getDay(v.fecha)   # MON, TUE, WED, THU, FRI, SAT, SUN
        emitIntermediate(day, 1)

def reduce(string key, list values):
    # key -> día de la semana ; values -> lista de 1s
    emit(key, len(values))

# b) Emails con más de 10 navegaciones
def map(list values):
    for v in values:
        emitIntermediate(v.email, 1)

def reduce(string key, list values):
    # key -> email
    if len(values) >= 10:
        emit(key, len(values))
```

(Fuente: Integrador 20230725, Ej. 9 — ejemplo concreto de Map-Reduce distinto del Word Count ya cubierto en Clase 10)', true),
('Clase 11', '¿Qué es el throttling o descarte de paquetes? ¿Tiene efectos negativos?', 'Ante una sobrecarga del sistema o de requests, el sistema recurre a disminuir la cantidad de requests procesadas o mensajes entregados, o bien a descartar paquetes, con el objetivo de liberar o disminuir el flujo de datos sobre el canal de comunicación.

Efectos negativos posibles:
- La información podría perderse (por ejemplo, si se utiliza un protocolo UDP "crudo").
- Los emisores tienen la responsabilidad de controlar no solo que el mensaje sea recibido, sino que sea enviado efectivamente, debiendo implementar una política de reintento ante la falta de respuesta.

(Fuente: Integrador 20250213, Ej. 1)', true),
('Clase 11', '¿Cómo se calculan los "9s" de disponibilidad de un sistema con 2 nodos de frontend idénticos (accedidos por los usuarios) que se comunican con 2 nodos de backend idénticos, asumiendo P(availability) = 0,95 para cada nodo y que el balanceo de carga es transparente (los load balancers no se caen)?', 'Primero se calcula la disponibilidad de un cluster de nodos redundantes (cualquiera sea, FE o BE, ya que son idénticos):

```
P(availability) = 1 - P(failure)
                = 1 - P(failure 1 & failure 2)
                = 1 - (0.05 * 0.05)
                = 1 - 0.0025
                = 0.9975   → disponibilidad de un cluster (FE o BE)
```

Como frontend y backend son clusters independientes y están encadenados (el usuario necesita a ambos), la disponibilidad del sistema es el producto de ambos clusters:

```
P(system availability) = P(frontend av.) * P(backend av.)
                        = 0.9975 * 0.9975 = 0.99500625 ≈ 0.9950
```

La disponibilidad del sistema es del 99,5%. (Combina en un mismo cálculo el caso de réplicas en paralelo dentro de cada tier con el caso de tiers encadenados entre sí.)

(Fuente: Integrador 20250220, Ej. 4)', true),
('Clase 13', 'Ejemplificá el uso de Direct Acyclic Graphs (DAGs) al diseñar el procesamiento de datos de todas las ventas diarias de una cadena de tiendas de ropa. Cada venta posee ID de tienda y un arreglo con: monto unitario, cantidad y código de producto (`venta = {id_tienda: [monto_unitario, cantidad, id_producto]}`). Se pretende obtener los 10 códigos de producto más vendidos, el monto promedio de venta y la cantidad de ventas con más de 3 productos.', 'El nodo raíz `VENTAS` se ramifica en tres queries independientes que pueden calcularse en paralelo, ya que no tienen dependencias entre sí:

- Q1 — 10 productos más vendidos: `SELECT SUM(cantidad) FROM ventas GROUP BY id_producto` → Ordenar DESC → TOP 10.
- Q2 — monto promedio de venta: `SELECT SUM(monto_unitario * cantidad) / COUNT(*) FROM ventas`.
- Q3 — ventas con más de 3 productos: `for venta in ventas: if len(venta) > 3 then print(venta)`.

Las tres ramas confluyen finalmente en un nodo "Retornar Resultados". Al modelarlo como DAG, el trabajo se paraleliza naturalmente entre las tres queries, evidenciando la ventaja de representar el dataflow como grafo acíclico en vez de un pipeline puramente secuencial.

(Fuente: Integrador 20220809, Ej. 9 — ejemplo aplicado de DAG distinto al conceptual ya cubierto en Clase 07)', true),
('Clase 15', 'Diseñá una arquitectura escalable para un sistema que debe: (a) recibir usuario, timestamp y cambios de canal realizados en Argentina y Brasil por usuarios con Smart TV de la marca LG que aceptaron términos y condiciones que incluyen monitoreo de uso; (b) consultar la cantidad de usuarios sintonizando cierto canal; (c) consultar los 5 canales más visualizados (por minutos) en un rango de días; (d) consultar la cantidad de usuarios con más de 1 visualización por día.', 'Endpoints:

```
POST /channel_change
  body: { userId: string (UUID), timestamp: datetime, channel: int,
          country: int, TVbrand: string, terms: bool }

GET /users?channel=...
  body: { total: int }

GET /topChannels?from=...&to=...
  body: { topChannels: string[] }

GET /frequentUsers
  body: { total: int }
```

Vista física: el `POST /channel_change` filtra por país, marca y términos/condiciones aceptados, y persiste los datos filtrados en un Storage Controller. A partir de esos datos filtrados se calculan de forma asíncrona/paralela dos resultados parciales — "cantidad de usuarios por canal" y "top 5 canales más visualizados" — cada uno con su propio almacenamiento de resultados parciales, que responde a los GETs correspondientes. La consulta de usuarios con más de 1 visualización/día se calcula sobre los mismos datos filtrados.

(Fuente: Integrador 20220802, Ej. 10 — ejercicio de diseño NALSD no presente entre los ya cubiertos en Clase 15)', true),
('Clase 17', '¿Cómo se clasifica la Redundancia como estrategia de tolerancia a fallos, y qué la diferencia de un ejemplo donde NO garantiza tolerancia a fallos?', 'La redundancia puede ser:
- Física → hardware, disco rígido de backup.
- De información → réplica de datos, backup de información.
- De tiempo → lógica de reintentos.

Ejemplo donde SÍ garantiza tolerancia a fallos: 2 nodos replicados con un load balancer que distribuye requests y, ante la caída de uno, redirige las requests al otro disponible (replicación pasiva).

Ejemplo donde NO la garantiza: dos discos físicos donde uno debería servir de respaldo del otro; si el segundo disco no estaba siendo espejado correctamente y el primero se rompe de forma inesperada, se pierde toda la información — la redundancia existía en el papel, pero no era efectiva en la práctica.

(Fuente: Integrador 20250213, Ej. 6 — clasificación física/información/tiempo no explícita en las flashcards de Clase 17)', true),
('Clase 17', 'Dentro de la Resiliencia de un sistema confiable (*dependable*), ¿qué es el Graceful Degradation?', 'Es el comportamiento aceptable que un sistema mantiene en presencia de fallos, aun siendo distinto del comportamiento normal ("está mal, pero no está tan mal"). Es la forma concreta en que se materializa la propiedad de Resiliencia: en vez de una falla total, el sistema se mantiene en un estado degradado pero utilizable.

(Fuente: Integrador 20230725, Ej. 6 — término no mencionado explícitamente en las flashcards de Clase 17, que listan las propiedades de dependability pero no "graceful degradation" como concepto aparte)', true),
('Clase 20', 'Dado un diagrama de tiempo con eventos entre tres procesos (P0, P1, P2) y mensajes cruzados entre ellos, ¿cómo se calculan los vectores de reloj y cómo se determina la relación entre dos eventos usando únicamente esos vectores?', 'Cada componente del vector se actualiza como:
- Evento interno: `local += 1`.
- Recepción de un mensaje: `P_j = max(e_j, msg_j)` componente a componente.

Para determinar la relación entre dos eventos B y G usando únicamente sus vectores:

```
B → G  ⟺  C(B) < C(G)
```

Es decir, todas las componentes de `C(B)` deben ser ≤ a las de `C(G)`, y al menos una estrictamente menor. Por ejemplo, si `C(B) = (0,1,1)` y `C(G) = (2,2,1)`, entonces `C(B) < C(G)` componente a componente (con al menos un `<` estricto), por lo que `B → G`.

Si ninguno de los dos vectores domina completamente al otro (ej. `C(D) = (0,1,2)` vs `C(G) = (2,2,1)`: la primera componente de D es menor pero la tercera es mayor), los eventos son concurrentes, no puede establecerse una relación causal entre ellos.

(Fuente: Integrador 20220802, Ej. 9 — ejemplo numérico aplicado del método ya descripto conceptualmente en Clase 20)', true)
) as v(deck, front, back, exam_flag)
where not exists (
  select 1 from public.cards c where c.deck = v.deck and c.front = v.front
);
