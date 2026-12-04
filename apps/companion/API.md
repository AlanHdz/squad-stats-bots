# Contrato companion ↔ servidor

El companion solo **lee** el cliente de LoL, guarda las partidas en su caché local y llama a estos 3 endpoints.
La lógica de negocio (deduplicar, categorizar, avisar en Discord) vive en Nest.

## Autenticación (sin que el usuario configure nada)

Cada petición lleva:

```
Authorization: Bearer <COMPANION_APP_KEY>
X-Install-Id: <uuid v4 de esta instalación>
Content-Type: application/json
User-Agent: squad-stats-companion/<versión>
```

- **`COMPANION_APP_KEY`** y **`COMPANION_SERVER_URL`** se fijan al **compilar** el companion (variables de entorno del build; en CI, secrets). El usuario no ve ni escribe nada.
- En el servidor pon la misma clave en el `.env` (`COMPANION_APP_KEY`) y compárala con `crypto.timingSafeEqual`. **No es un secreto real:** se puede extraer del `.exe`. Solo filtra tráfico que no viene de la app. Si se filtra, rótala y publica una versión nueva.
- **`X-Install-Id`** es un UUID que el companion genera la primera vez que se abre y guarda en `config.json`. No cambia hasta que se reinstala.
- **Quién es el usuario lo decide el `puuid`**, que viene del cliente de LoL y que ya verificaste con `/registrar` (reto del ícono de perfil). Ya no hace falta `/companion` ni tokens por usuario.

Reglas del servidor:

1. Clave incorrecta → `401`.
2. El `puuid` no es de un `Player` registrado → `403` (la app muestra: "Usa /registrar en Discord").
3. En `/companion/matches`, el `puuid` debe aparecer en `game.participantIdentities[].player.puuid`; si no → `400`.
4. Registra la instalación: `CompanionDevice { installId @id, playerId, firstSeenAt, lastSeenAt, revokedAt? }`.
   - Primera vez que ves ese `installId` → crea el registro ligado al jugador de ese `puuid`. Si el jugador ya tenía otra instalación, avisa en un canal de admin de Discord ("nueva PC para X"), así detectas a quien intente subir datos a nombre de otro.
   - `installId` revocado, o que ya está ligado a otro jugador → `403`.
5. Rate limit por `installId` (por ejemplo, 120 peticiones por minuto).

| Respuesta | Qué hace el companion |
|---|---|
| `2xx` / `409` | OK (`409` = la partida ya existía) |
| `401` | Deja de enviar y muestra "Esta versión ya no es válida. Descarga la última." |
| `403` | Deja de enviar mientras esa cuenta siga abierta y muestra "Usa /registrar en Discord" |
| otro / sin red | Lo registra en el log y reintenta en la siguiente sincronización |

## Compilar con el servidor y la clave

```bash
COMPANION_SERVER_URL=https://tu-dominio COMPANION_APP_KEY=... pnpm tauri build
```

Para desarrollo contra tu servidor local:

```bash
COMPANION_SERVER_URL=http://localhost:3000 COMPANION_APP_KEY=dev pnpm tauri dev
```

En **Ajustes → Avanzado** también puedes apuntar la app a otro servidor sin recompilar (la clave sigue siendo la del build).

## `POST /companion/matches`

Una partida por petición, con el JSON **crudo** de `GET /lol-match-history/v1/games/{gameId}` del LCU.

```json
{ "puuid": "f55d43d5-…", "game": { "gameId": 1766935823, "platformId": "LA1", "queueId": 2400, "...": "..." } }
```

- **Id de la partida:** `${platformId}_${gameId}`. Es el mismo formato que el matchId de match-v5, así que deduplica con lo que ya llega por la API de Riot. Haz upsert.
- **Límite de body:** cada partida pesa 30–80 KB y Express acepta 100 KB por defecto. Súbelo con `app.useBodyParser('json', { limit: '1mb' })`.
- Valida el shape con Zod: el contenido viene de la PC de un amigo.

### Formato real (verificado con partidas del 4 de diciembre de 2026)

Raíz: `gameId, platformId, gameCreation (ms), gameDuration (s), gameMode, gameType, gameVersion, queueId, mapId, participants[], participantIdentities[], teams[]`.

`participants[]` y `participantIdentities[]` se unen por `participantId`.

| Tu columna | LCU |
|---|---|
| `Match.id` | `${platformId}_${gameId}` |
| `Match.queueId` | `queueId` |
| `Match.gameStartAt` | `gameCreation` |
| `Match.durationSec` | `gameDuration` |
| `Match.gameVersion` | `gameVersion` |
| `Match.remake` | `gameDuration < 300` o algún `stats.gameEndedInEarlySurrender` |
| `Match.raw` | `game` completo. Agrega una columna `source` (`RIOT_API` \| `LCU`), porque los formatos son distintos |
| puuid | `participantIdentities[].player.puuid` (crea `MatchParticipant` solo para jugadores registrados) |
| `championId` | `participants[].championId` (el nombre sale de DDragon) |
| `teamId` | `participants[].teamId` |
| `win` | `stats.win` |
| `kills / deaths / assists` | `stats.kills / deaths / assists` |
| `cs` | `stats.totalMinionsKilled + stats.neutralMinionsKilled` |
| `damageToChampions` | `stats.totalDamageDealtToChampions` |
| `visionScore` | `stats.visionScore` (es 0 en ARAM) |
| `goldEarned` | `stats.goldEarned` |
| `pentaKills` | `stats.pentaKills` (también `doubleKills`, `tripleKills`, `quadraKills`) |
| augments (Mayhem/Arena) | `stats.playerAugment1..6` (0 = vacío). Los nombres están en `/lol-game-data/assets/v1/cherry-augments.json` |
| `teamPosition` | no viene igual que en match-v5: `null` |

### Categorías

| Categoría | Regla |
|---|---|
| Personalizada | `gameType == "CUSTOM_GAME"`. Va primero, porque la cola 3270 "ARAM: Caos" 4v4 es personalizada |
| Solo/Duo | 420 |
| Flex | 440 |
| Normal | 400, 430, 480, 490 |
| ARAM | 450 |
| ARAM: Caos (Mayhem) | 2400, o `gameMode == "KIWI"` |
| Arena | 1700, 1710, o `gameMode == "CHERRY"` |
| Bots | 830–899 |
| Otro | lo demás |

**Win rate con amigos:** partidas donde dos o más `MatchParticipant` registrados comparten `matchId` y `teamId`.

## `POST /companion/presence`

Se manda cuando cambia la fase o el campeón, y si no cambia nada, cada 60 s. Al cerrar LoL se manda `Offline`.

```json
{ "puuid": "f55d43d5-…", "phase": "InProgress", "queueId": 2400, "gameMode": "KIWI", "gameId": 1766935823, "championId": 266 }
```

- `phase`: `None`, `Lobby`, `Matchmaking`, `ReadyCheck`, `ChampSelect`, `GameStart`, `InProgress`, `Reconnect`, `WaitingForStats`, `PreEndOfGame`, `EndOfGame` u `Offline`.
- `queueId`, `gameMode` y `gameId` solo vienen en `ChampSelect`, `GameStart`, `InProgress` y `Reconnect`. `championId` es el último que se vio en la selección.
- Guárdalo en Redis `presence:{playerId}` con TTL de ~150 s, para que la presencia expire sola si la PC se apaga.
- Aviso en Discord: cuando la fase pasa a `InProgress` con un `gameId` nuevo, deduplica por `gameId`. Responde `204`.

## Probar sin servidor

```bash
cd apps/companion/src-tauri && cargo run -- --dump ../dump 5
```
