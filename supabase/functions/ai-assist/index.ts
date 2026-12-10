// Supabase Edge Function — Groq AI Assistant
// La clé API Groq est UNIQUEMENT accessible côté serveur ici, jamais dans le navigateur.
// Deno runtime

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'

const GROQ_API_KEY = Deno.env.get('GROQ_API_KEY')
const GROQ_API_URL = 'https://api.groq.com/openai/v1/chat/completions'

serve(async (req) => {
  // CORS
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      },
    })
  }

  if (!GROQ_API_KEY) {
    return new Response(
      JSON.stringify({ error: 'GROQ_API_KEY non configurée', suggestions: getFallbackSuggestions() }),
      { status: 200, headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' } }
    )
  }

  let body: Record<string, unknown>
  try {
    body = await req.json()
  } catch {
    return new Response(JSON.stringify({ error: 'Corps invalide' }), { status: 400 })
  }

  const { request_type, game_name, duration_minutes, player_count, tracker_count, hunted_count, extra_context } = body

  const prompts: Record<string, string> = {
    scenario: `Tu es un assistant pour un jeu de traque en temps réel appelé MIRAX.
La partie s'appelle "${game_name}", dure ${duration_minutes} minutes, avec ${player_count} joueurs (${tracker_count} Traqueurs vs ${hunted_count} Recherchés).
Contexte supplémentaire : ${extra_context || 'aucun'}

Génère un scénario de jeu original et engageant avec :
- Un titre
- Une mise en scène narrative
- 3 règles spéciales pour cette partie
- Un objectif caché pour chaque équipe

IMPORTANT : Ne suggère JAMAIS de zones dangereuses réelles, de contacts physiques obligatoires ou d'actions mettant les joueurs en danger.
Réponds en JSON : {"suggestions": [{"type": "scenario", "title": "...", "content": "..."}]}`,

    clue: `Tu es un assistant pour MIRAX, jeu de traque.
Partie : ${game_name}, ${player_count} joueurs.
${extra_context ? `Contexte : ${extra_context}` : ''}

Génère 3 indices géographiques créatifs pour les Traqueurs. Chaque indice doit être vague mais utile, sans révéler directement la position.
Ne mentionne PAS de lieux dangereux.
Réponds en JSON : {"suggestions": [{"type": "clue", "title": "...", "content": "..."}]}`,

    event: `Tu es un assistant pour MIRAX.
Partie : ${game_name}, ${player_count} joueurs, ${duration_minutes} min.
${extra_context ? `Contexte : ${extra_context}` : ''}

Propose 3 événements surprises pour relancer la partie. Chaque événement doit être fun, équitable et sans danger réel.
Réponds en JSON : {"suggestions": [{"type": "event", "title": "...", "content": "..."}]}`,

    balance: `Tu es un assistant équilibrage pour MIRAX.
Partie : ${tracker_count} Traqueurs vs ${hunted_count} Recherchés.
${extra_context ? `Contexte : ${extra_context}` : ''}

Analyse le déséquilibre et propose 3 ajustements pour équilibrer la partie (bonus, règles temporaires, indices).
Ne suggère rien de dangereux physiquement.
Réponds en JSON : {"suggestions": [{"type": "event", "title": "...", "content": "..."}]}`,
  }

  const prompt = prompts[request_type as string] || prompts.clue

  try {
    const response = await fetch(GROQ_API_URL, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${GROQ_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'llama3-8b-8192', // Modèle gratuit Groq
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.8,
        max_tokens: 1024,
      }),
    })

    if (!response.ok) {
      throw new Error(`Groq API error: ${response.status}`)
    }

    const data = await response.json()
    const content = data.choices?.[0]?.message?.content ?? '{}'

    // Parse le JSON de la réponse IA
    let parsed: { suggestions: unknown[] }
    try {
      // Extrait le JSON de la réponse (l'IA peut ajouter du texte autour)
      const match = content.match(/\{[\s\S]*\}/)
      parsed = match ? JSON.parse(match[0]) : { suggestions: [] }
    } catch {
      parsed = { suggestions: [] }
    }

    return new Response(
      JSON.stringify({ suggestions: parsed.suggestions || [] }),
      { headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' } }
    )
  } catch (err) {
    console.error('Groq error:', err)
    return new Response(
      JSON.stringify({ suggestions: getFallbackSuggestions() }),
      { headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' } }
    )
  }
})

// Suggestions de secours si l'IA est indisponible
function getFallbackSuggestions() {
  return [
    { type: 'clue', title: 'Indice classique', content: 'Les Recherchés se trouvent dans la moitié nord de la zone de jeu.' },
    { type: 'event', title: 'Brouillard de guerre', content: 'Pendant 5 minutes, tous les joueurs doivent se déplacer silencieusement.' },
    { type: 'event', title: 'Zone de sécurité', content: 'Une zone neutre est déclarée. Les deux équipes peuvent s\'y reposer pendant 2 minutes.' },
  ]
}
