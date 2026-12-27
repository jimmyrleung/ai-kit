# Lesson Script — Async Queues in Practice (7 screens)

| screen | movement | kind | step | voice (en-US, <= 30 words) | voice (pt-BR, <= 30 words) | causal motion (real object · from -> to · state change · active part) |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | hook | opening | stall | Order #42 triggers an 18-second PDF build inside the API, stalling new callers behind it. | O pedido #42 dispara um PDF de 18 s dentro da API, travando novas chamadas atrás dele. | `#42` enters API; API turns red `18s busy`; `#43` and `#44` stall outside |
| 1 | hook | opening | question | How does the API answer in milliseconds without dropping the 18-second work? | Como a API responde em milissegundos sem perder o trabalho de 18 segundos? | Stalled requests pulse amber; gap opens toward off-thread handoff |
| 2 | revelation | mock | send | Send order #42 to an asynchronous endpoint and watch the response header. | Envie o pedido #42 a um endpoint assíncrono e observe o cabeçalho da resposta. | `curl -i -X POST https://api.example/orders` types cleanly |
| 2 | revelation | mock | reply | The API answers 202 Accepted in 40 ms — the PDF has not even started yet. | A API responde 202 Accepted em 40 ms — o PDF ainda nem começou. | `HTTP/1.1 202 Accepted` and `status: queued` highlight |
| 3 | vocabulary | explain | define | (scene voice) A queue stores pending jobs; a worker runs them off the API thread. | (scene voice) Uma fila guarda tarefas pendentes; um worker as executa fora da API. | Queue stack and worker module enter with role accents |
| 4 | mechanism | diagram | arrive | Client sends order #42; the API receives it in one single-worker simplified setup. | O cliente envia o pedido #42; a API o recebe neste arranjo simples com um worker. | `POST` pill · Client -> API · HUD `in-flight 0->1` · API glows blue |
| 4 | mechanism | diagram | enqueue | The API puts #42 in the queue and replies 202 immediately, freeing its slot in 40 ms. | A API coloca #42 na fila e já responde 202, liberando seu slot em 40 ms. | `#42` · API -> Queue · queue `0->1`; `202` · API -> Client · queue glows amber |
| 4 | mechanism | diagram | process | The worker pulls #42 from the queue and builds the 18-second PDF off-thread. | O worker retira #42 da fila e gera o PDF de 18 segundos em paralelo. | `#42` · Queue -> Worker · queue `1->0`, worker `building` · worker glows green |
| 4 | mechanism | diagram | save | The worker writes the finished invoice row to the database; the queue stays empty. | O worker grava a linha da fatura pronta no banco; a fila fica vazia. | `INSERT` · Worker -> DB · DB `0->1 row` · DB cylinder glows green |
| 5 | real proof | mock | code | The handler does two things in order: enqueue #42, then return 202 right away. | O handler faz duas coisas na ordem: enfileira #42 e devolve 202 na hora. | Lines 2–3 highlight with causal pins linking directly to diagram steps |
| 6 | practice | practice | prompt | (scene voice) Fresh case: POST /reports #91 takes 12 s, and the worker is offline for 30 s. What happens? | (scene voice) Caso novo: POST /reports #91 leva 12 s e o worker cai por 30 s. O que acontece? | 3 choice cards + distinct causal feedback per choice |
| 7 | closing | summary | wrap | Next time an endpoint runs slow work, separate accepting the request from finishing it. | Da próxima vez que um endpoint tiver trabalho lento, separe aceitar o pedido de concluí-lo. | 3 takeaway cards enter in sequence |

## Pre-code Gate P2 checks

- Terms -> defining screen: `queue`: screen 3, `worker`: screen 3, `202 Accepted`: screen 2
- Kind sequence (never > 3 identical in a row): `opening -> mock -> explain -> diagram -> mock -> practice -> summary`
- All 8 movements covered: hook [x] revelation [x] vocabulary [x] model [x] mechanism [x] real proof [x] practice [x] closing [x]
- Practice coverage (fresh cases): predict [x] failure [x] (depth 1 exemplar)
- Simplifications and where stated: single queue and single worker -> screen 4 step `arrive`
- Read-aloud test (en-US): pass
- Read-aloud test (pt-BR): pass
- One voice per step verified: pass
- Causal motion verified: pass (real `POST`, `#42`, `202`, `INSERT` payloads drive HUD and node state)
- Inferred tone and viewport: technical, desktop + mobile
