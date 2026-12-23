# Papučka Taxi

Webová aplikácia na plánovanie smien a vozidiel. Rozhranie je v slovenčine. Návrh a publikovaný rozpis sú oddelené.

Docker zostaví rozhranie React a spustí server Python. Vyžaduje pripravenú databázu PostgreSQL so súkromnou schémou papucka. Pripojenie DATABASE_URL a tajomstvo PEPPER patria do chránených premenných služby. Adresa aplikácie sa prevezme z RENDER_EXTERNAL_URL alebo ORIGIN.

Repozitár neobsahuje prevádzkové údaje ani prístupové kódy.
