# Squad Stats Bot

Private Discord bot + web dashboard for a closed group of friends who play League of Legends on LAN.

- Weekly fun awards based on the group's matches
- Yearly "Wrapped" summary per player and for the group
- Win/loss predictions with free virtual points (no real money, no prizes, points can't be bought or redeemed)
- Clash helper: role assignment and champion pool suggestions

Stack: NestJS, discord.js (Necord), PostgreSQL + Prisma, Redis + BullMQ, Vue 3.

The Riot API key lives only in the backend and is never committed or exposed to the frontend.