# Spatula API

Run with Node 18 or newer:

```bash
npm start
```

The API runs at `http://localhost:3001` by default (`PORT` overrides it). Data is held in memory for this prototype.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/health` | Service health check |
| `GET` | `/api/me` | Current prototype user |
| `GET`, `POST` | `/api/posts` | List/create cooking posts |
| `GET`, `PATCH`, `DELETE` | `/api/posts/:id` | Read/update/delete a post |
| `POST` | `/api/posts/:id/ratings` | Create or update a 1–5 rating |
| `POST` | `/api/posts/:id/comments` | Comment on a dish |
| `POST`, `DELETE` | `/api/posts/:id/save` | Save/unsave a dish |

`GET /api/posts` accepts `q`, `tag`, and `saved=true` filters. `POST /api/posts` requires `title` and `description`; it also accepts `imageUrl`, `recipeUrl`, `ingredients`, `notes`, `rating`, `cookTime`, `servings`, and `tags`.
