const http = require('node:http');
const { randomUUID } = require('node:crypto');

const port = Number(process.env.PORT || 3001);
const currentUser = { id: 'u-me', name: 'You', handle: 'homecook' };

const posts = [
  {
    id: 'p-1',
    title: 'Sunday tomato confit pasta',
    description: 'Slow roasted tomatoes, lots of garlic, and a shower of parmesan.',
    imageUrl: 'https://images.unsplash.com/photo-1621996346565-e3dbc646d9a9?auto=format&fit=crop&w=1200&q=80',
    recipeUrl: '',
    ingredients: ['spaghetti', 'cherry tomatoes', 'garlic', 'parmesan'],
    notes: 'The tomatoes need the full hour. Finish with pasta water.',
    rating: 5,
    cookTime: 75,
    servings: 4,
    tags: ['pasta', 'weekend'],
    author: { id: 'u-1', name: 'Maya Chen', handle: 'mayacooks' },
    createdAt: '2026-08-23T18:30:00.000Z',
    ratings: [],
    comments: [],
    savedBy: []
  },
  {
    id: 'p-2',
    title: 'Crispy tofu rice bowls',
    description: 'A bright, quick dinner with cucumber, avocado, and sesame dressing.',
    imageUrl: 'https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=1200&q=80',
    recipeUrl: '',
    ingredients: ['tofu', 'rice', 'cucumber', 'avocado'],
    notes: 'Press the tofu before tossing it in cornstarch.',
    rating: 4,
    cookTime: 35,
    servings: 2,
    tags: ['vegetarian', 'weeknight'],
    author: { id: 'u-2', name: 'Jon Bell', handle: 'jonathaneats' },
    createdAt: '2026-08-22T19:10:00.000Z',
    ratings: [],
    comments: [],
    savedBy: []
  }
];

function send(response, status, body) {
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Methods': 'GET,POST,PATCH,DELETE,OPTIONS'
  });
  response.end(JSON.stringify(body));
}

function present(post) {
  const communityRating = post.ratings.length
    ? Number((post.ratings.reduce((sum, item) => sum + item.value, 0) / post.ratings.length).toFixed(1))
    : null;
  return {
    ...post,
    communityRating,
    ratingCount: post.ratings.length,
    commentCount: post.comments.length,
    isSaved: post.savedBy.includes(currentUser.id)
  };
}

function readBody(request) {
  return new Promise((resolve, reject) => {
    let raw = '';
    request.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 1_000_000) request.destroy();
    });
    request.on('end', () => {
      try { resolve(raw ? JSON.parse(raw) : {}); } catch { reject(new Error('Request body must be valid JSON.')); }
    });
    request.on('error', reject);
  });
}

function findPost(id) {
  return posts.find((post) => post.id === id);
}

function validRating(value) {
  return Number.isInteger(value) && value >= 1 && value <= 5;
}

const server = http.createServer(async (request, response) => {
  if (request.method === 'OPTIONS') return send(response, 204, {});
  const url = new URL(request.url, `http://${request.headers.host}`);
  const parts = url.pathname.split('/').filter(Boolean);

  try {
    if (request.method === 'GET' && url.pathname === '/health') {
      return send(response, 200, { ok: true, service: 'spatula-api' });
    }

    if (request.method === 'GET' && url.pathname === '/api/me') return send(response, 200, currentUser);

    if (parts[0] !== 'api' || parts[1] !== 'posts') return send(response, 404, { error: 'Route not found.' });

    if (request.method === 'GET' && parts.length === 2) {
      const tag = url.searchParams.get('tag')?.toLowerCase();
      const query = url.searchParams.get('q')?.toLowerCase();
      const saved = url.searchParams.get('saved') === 'true';
      const result = posts.filter((post) => {
        const searchable = `${post.title} ${post.description} ${post.tags.join(' ')}`.toLowerCase();
        return (!tag || post.tags.map((item) => item.toLowerCase()).includes(tag)) &&
          (!query || searchable.includes(query)) && (!saved || post.savedBy.includes(currentUser.id));
      }).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).map(present);
      return send(response, 200, { posts: result });
    }

    if (request.method === 'POST' && parts.length === 2) {
      const body = await readBody(request);
      if (!body.title?.trim() || !body.description?.trim()) return send(response, 422, { error: 'A title and description are required.' });
      if (body.rating != null && !validRating(body.rating)) return send(response, 422, { error: 'Rating must be an integer from 1 to 5.' });
      const post = {
        id: randomUUID(), title: body.title.trim(), description: body.description.trim(),
        imageUrl: body.imageUrl || '', recipeUrl: body.recipeUrl || '', ingredients: Array.isArray(body.ingredients) ? body.ingredients : [],
        notes: body.notes || '', rating: body.rating || null, cookTime: Number(body.cookTime) || null,
        servings: Number(body.servings) || null, tags: Array.isArray(body.tags) ? body.tags : [], author: currentUser,
        createdAt: new Date().toISOString(), ratings: [], comments: [], savedBy: []
      };
      posts.push(post);
      return send(response, 201, { post: present(post) });
    }

    const post = findPost(parts[2]);
    if (!post) return send(response, 404, { error: 'Post not found.' });

    if (request.method === 'GET' && parts.length === 3) return send(response, 200, { post: present(post) });

    if (request.method === 'PATCH' && parts.length === 3) {
      if (post.author.id !== currentUser.id) return send(response, 403, { error: 'You can only edit your own posts.' });
      const body = await readBody(request);
      for (const key of ['title', 'description', 'imageUrl', 'recipeUrl', 'ingredients', 'notes', 'cookTime', 'servings', 'tags']) {
        if (body[key] !== undefined) post[key] = body[key];
      }
      if (body.rating !== undefined) {
        if (!validRating(body.rating)) return send(response, 422, { error: 'Rating must be an integer from 1 to 5.' });
        post.rating = body.rating;
      }
      return send(response, 200, { post: present(post) });
    }

    if (request.method === 'DELETE' && parts.length === 3) {
      if (post.author.id !== currentUser.id) return send(response, 403, { error: 'You can only delete your own posts.' });
      posts.splice(posts.indexOf(post), 1);
      return send(response, 204, {});
    }

    if (request.method === 'POST' && parts[3] === 'ratings') {
      const body = await readBody(request);
      if (!validRating(body.value)) return send(response, 422, { error: 'Rating must be an integer from 1 to 5.' });
      const existing = post.ratings.find((rating) => rating.userId === currentUser.id);
      if (existing) existing.value = body.value;
      else post.ratings.push({ id: randomUUID(), userId: currentUser.id, value: body.value, createdAt: new Date().toISOString() });
      return send(response, 200, { post: present(post) });
    }

    if (request.method === 'POST' && parts[3] === 'comments') {
      const body = await readBody(request);
      if (!body.body?.trim()) return send(response, 422, { error: 'A comment cannot be empty.' });
      const comment = { id: randomUUID(), body: body.body.trim(), author: currentUser, createdAt: new Date().toISOString() };
      post.comments.push(comment);
      return send(response, 201, { comment, post: present(post) });
    }

    if (request.method === 'POST' && parts[3] === 'save') {
      if (!post.savedBy.includes(currentUser.id)) post.savedBy.push(currentUser.id);
      return send(response, 200, { post: present(post) });
    }
    if (request.method === 'DELETE' && parts[3] === 'save') {
      post.savedBy = post.savedBy.filter((id) => id !== currentUser.id);
      return send(response, 200, { post: present(post) });
    }
    return send(response, 404, { error: 'Route not found.' });
  } catch (error) {
    return send(response, 400, { error: error.message || 'Bad request.' });
  }
});

server.listen(port, () => console.log(`Spatula API listening on http://localhost:${port}`));
