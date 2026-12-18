# Token and its code — data

| What                   | Where                                                                                                                  | Form                                                   | Lifetime                                                                      |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ | ----------------------------------------------------------------------------- |
| The token              | the server process's memory ([server/token.mjs](../../../server/token.mjs))                                            | a string, never on disk, never in the server's own env | until the studio stops                                                        |
| The kept token         | the browser's IndexedDB of the page's origin (`127.0.0.1:26300`) : database `anim-studio`, store `vault`, key `access` | one record, below                                      | until « Oublier », 5 wrong codes, a new token kept, or a token Claude refuses |
| The token's issue date | `localStorage` `anim-studio.tokenIssued`                                                                               | `YYYY-MM-DD`, no secret                                | until changed                                                                 |

The record :

| Field        | Type                  | Meaning                                                                                                            |
| ------------ | --------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `v`          | number                | format version, `1`                                                                                                |
| `kind`       | `'pin'` \| `'phrase'` | what the unlock screen asks for                                                                                    |
| `salt`       | `Uint8Array(16)`      | PBKDF2 salt, random at each seal                                                                                   |
| `iv`         | `Uint8Array(12)`      | AES-GCM IV, random at each seal                                                                                    |
| `iterations` | number                | PBKDF2-SHA-256 iterations used, `600000` today (kept per record, so a later raise reads older records)             |
| `data`       | `ArrayBuffer`         | the token, AES-256-GCM encrypted, with the tag ; additional data `anim-studio vault v1`                            |
| `triesLeft`  | number                | 5 after a seal or a good code ; lowered before each check ; the record is deleted when a wrong code brings it to 0 |

Neither the code nor the key is stored : the key is derived at each check and is not
extractable. The plain token lives in the page only between decrypting and the `POST
/api/token` that follows, and between a paste and « Garder » / « Pas cette fois ».
