# Glossary

Vocabulary for Spellbound Clash. These words mean one thing each; the code and any spec should use them as written here.

| Term | Meaning |
|------|---------|
| **Player** | The person's identity in the game. A Player has a unique username and can sign in from any device. |
| **Session Token** | Proof that a Player signed in. It authorises requests on that Player's behalf, but it is not an identity and carries no progress. |
| **Save** | A Player's progress: where they are, what they own, how far they have got. A Save belongs to exactly one Player and never carries identity material. |
| **Local Credential** | The copy of a Player's sign-in details kept on one device so the game can be opened while offline. It never leaves that device. |
| **Leaderboard Row** | One Player's best result on one difficulty. A Player has at most one row per difficulty, and later results can only improve it. Rows from every difficulty share one ranking. |
| **Zone** | A themed region of the map containing its own enemies. Zones unlock in order. |
| **Battle** | The question-and-answer encounter that starts when the player touches an enemy. |
