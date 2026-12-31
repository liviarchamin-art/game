import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

class ApiError extends Error {
  status: number;
  constructor(message: string, status = 400) { super(message); this.status = status; }
}

const truthPrompts = [
  "What's the funniest first impression you had of someone at this table?",
  "What's one little thing that makes you smile every time?",
  "What's a harmless secret talent you have?",
  "Which memory from this year would you replay?",
  "What's the most ridiculous thing you've believed for way too long?",
  "When did you last laugh so hard you couldn't breathe?",
  "What's one thing you'd love your friends to do more often?",
  "What song instantly puts you in a good mood?",
  "What's a tiny fear you know is a little silly?",
  "Who is most dramatic when hungry, and why?",
  "What's the weirdest food combination you actually enjoy?",
  "What compliment do you secretly love hearing?",
  "What is your funniest autocorrect mistake?",
  "Which skill would you love to learn?",
  "Which fictional character are you most like?",
  "What is something you're surprisingly good at?",
  "What spontaneous adventure would you try?",
  "If you had a free day and a tiny budget, what would you do?",
  "What habit of yours deserves its own award?",
  "What is the funniest nickname someone could give you?",
  "What is something you changed your mind about recently?",
  "When was the last time you felt proud of yourself?",
  "If your camera roll could roast you, what would it say?",
  "What tiny habit would you like to improve?",
  "What would your personal warning label say?",
  "Who at this table would be the worst person to share a tiny hotel room with, and why?",
  "What's the most embarrassing thing you've done while trying to look cool?",
  "Which person here could talk their way out of almost anything?",
  "What's a green flag that instantly gets your attention?",
  "What's the pettiest reason you've ever judged someone?",
  "Who here would accidentally become famous, and for what?",
  "What's one message you typed, deleted, and then regretted not sending?",
  "What's your most unserious dating red flag?",
  "Who would you trust to plan a surprise date, and who would ruin the surprise?",
  "What's the boldest compliment you wish someone would give you?",
  "What's a harmless secret you have never admitted at this table?",
  "Who here gives the most suspiciously confident advice?",
  "What's the funniest excuse you've used to avoid plans?",
  "What's one thing that makes you jealous in the most ridiculous way?",
  "Who at this table would survive a reality show the longest?",
  "What's your most chaotic 2 a.m. thought?",
  "Which player would you pick as your teammate in a zombie movie, and why?",
  "What's the most awkward flirting attempt you've witnessed?",
  "What's one question you hope nobody asks you tonight?"
];
const darePrompts = [
  "Do a 10-second dance. No excuses. 💃",
  "Give the person on your left a dramatic compliment.",
  "Imitate your favourite emoji using only your face.",
  "Invent a secret handshake with another player.",
  "Create a five-second theme song for this table.",
  "Speak like a sports commentator for the next 30 seconds.",
  "Tell a joke and try not to laugh at your own punchline.",
  "Do your best impression of another player for 15 seconds.",
  "Describe the player opposite you using only three words.",
  "Make up a ridiculous advert for the nearest object.",
  "Strike your most dramatic victory pose and hold it for 10 seconds.",
  "Say a tongue twister three times quickly.",
  "Give another player a silly royal title and announce it formally.",
  "Sing a few seconds of a song you know (keep it clean 😭).",
  "Use only questions for your next three sentences.",
  "Draw a silly self-portrait with your eyes closed.",
  "Describe your day like a nature documentary narrator.",
  "Send three emojis that describe your current mood.",
  "Invent a ridiculous origin story for something nearby.",
  "Do your best runway walk across the room.",
  "Give a weather forecast for another player's personality.",
  "Talk like a robot for 20 seconds.",
  "Make the funniest face you can and hold it for five seconds.",
  "Name five things you like in ten seconds.",
  "Turn your last snack into a dramatic restaurant review.",
  "Give someone at the table a painfully specific compliment.",
  "Act like you're trying to impress your crush for 15 seconds — keep it PG.",
  "Let the table give you a ridiculous nickname for the next two rounds.",
  "Deliver a fake apology to the nearest object.",
  "Describe your ideal date like a movie trailer.",
  "Give your best innocent-but-dramatic wink to the camera.",
  "Speak like a villain explaining why you stole the last biscuit.",
  "Re-enact how you behave when your favourite person texts you.",
  "Give another player a 5-second award acceptance speech."
];

const shuffle = <T>(items: T[]): T[] => {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
};
const hashKey = async (key: string) => {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key));
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("");
};
const validRoom = (value: unknown) => /^[A-Z0-9]{6}$/.test(String(value || "").trim().toUpperCase());
const validKey = (value: unknown) => typeof value === "string" && /^[a-f0-9]{64}$/i.test(value);
const cleanName = (value: unknown) => String(value || "").trim().slice(0, 30);
const cleanAvatar = (value: unknown) => String(value || "🫛").slice(0, 20);

function makeHand() {
  return shuffle(["rebound", "deny"]);
}
function makeDeck() {
  const deck = [
    ...truthPrompts.map((text, i) => ({ id: "T" + String(i + 1).padStart(2, "0"), type: "truth", text })),
    ...darePrompts.map((text, i) => ({ id: "D" + String(i + 1).padStart(2, "0"), type: "dare", text }))
  ];
  return shuffle(deck);
}
function drawQuestionCard(state: any) {
  let index = state.deck.findIndex((card: any) => card.type === "truth");
  if (index < 0) {
    const recycled = (state.discard || []).filter((card: any) => card.type === "truth");
    state.discard = (state.discard || []).filter((card: any) => card.type !== "truth");
    state.deck = shuffle([...state.deck, ...recycled]);
    index = state.deck.findIndex((card: any) => card.type === "truth");
  }
  return index >= 0 ? state.deck.splice(index, 1)[0] : null;
}
function makeQuestionHand(state: any) {
  return [drawQuestionCard(state), drawQuestionCard(state), null, null];
}
function ensureCardSetup(state: any) {
  state.questionDrawnAt = state.questionDrawnAt || {};
  for (const player of state.players || []) {
    const powers = Array.from(new Set((player.hand || []).filter((card: string) => ["rebound", "deny"].includes(card))));
    player.hand = powers.slice(0, 2);
    if (!Array.isArray(player.questionHand)) {
      player.questionHand = makeQuestionHand(state);
    } else {
      player.questionHand = player.questionHand.slice(0, 4);
      while (player.questionHand.length < 4) player.questionHand.push(null);
      let filled = player.questionHand.filter(Boolean).length;
      while (filled < 2) {
        const empty = player.questionHand.findIndex((card: any) => !card);
        if (empty < 0) break;
        const card = drawQuestionCard(state);
        if (!card) break;
        player.questionHand[empty] = card;
        filled++;
      }
    }
  }
}
function addEvent(state: any, text: string) {
  state.events = [{ text, at: new Date().toISOString() }, ...(state.events || [])].slice(0, 12);
}
function findPlayer(state: any, player: any) {
  return state.players.find((p: any) => p.slot === player.slot);
}
function nextSlot(state: any, after: number) {
  const slots = state.players.map((p: any) => p.slot).sort((a: number, b: number) => a - b);
  const index = slots.indexOf(after);
  return slots[(index + 1) % slots.length];
}
function publicState(state: any, player: any, version: number) {
  const you = findPlayer(state, player);
  return {
    roomCode: state.roomCode,
    status: state.status,
    maxPlayers: state.maxPlayers,
    version,
    players: state.players.map((p: any) => ({
      slot: p.slot, name: p.name, avatar: p.avatar, score: p.score
    })),
    currentTurn: state.currentTurn,
    turnNumber: state.turnNumber,
    activeChallenge: state.activeChallenge ? {
      cardId: state.activeChallenge.cardId,
      type: state.activeChallenge.type,
      text: state.activeChallenge.text,
      questionSlotIndex: state.activeChallenge.questionSlotIndex,
      challengerSlot: state.activeChallenge.challengerSlot,
      targetSlot: state.activeChallenge.targetSlot,
      reboundUsed: state.activeChallenge.reboundUsed
    } : null,
    yourSlot: you.slot,
    yourHand: Array.from(new Set(you.hand || [])).slice(0, 2),
    yourQuestionHand: you.questionHand || [null, null, null, null],
    questionDrawnThisTurn: Number((state.questionDrawnAt || {})[you.slot] || 0) === Number(state.turnNumber),
    deckCount: state.deck.length,
    discardCount: state.discard.length,
    events: state.events || []
  };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);

  const url = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !serviceKey) return json({ error: "Game service is not configured." }, 500);
  const db = createClient(url, serviceKey, { auth: { persistSession: false } });

  try {
    const body = await req.json();
    const action = String(body.action || "");

    // Existing TWO PEAS quiz actions remain available.
    if (action === "submit") {
      const room = String(body.roomCode || "").trim().toUpperCase();
      const slot = body.playerSlot;
      const name = String(body.playerName || "").trim();
      const answers = body.answers;
      if (!/^[A-Z0-9-]{4,24}$/.test(room)) throw new ApiError("Invalid room code.");
      if (!["partner_a", "partner_b"].includes(slot)) throw new ApiError("Choose a player slot.");
      if (!name || name.length > 40 || !answers || typeof answers !== "object" || Array.isArray(answers)) {
        throw new ApiError("Check your name and answers.");
      }
      const { error } = await db.from("couple_submissions").upsert({
        room_code: room, player_slot: slot, player_name: name, answers,
        submitted_at: new Date().toISOString()
      }, { onConflict: "room_code,player_slot" });
      if (error) throw error;
      const { count } = await db.from("couple_submissions").select("id", { count: "exact", head: true }).eq("room_code", room);
      return json({ success: true, bothSubmitted: (count ?? 0) >= 2 });
    }

    if (action === "reveal") {
      const room = String(body.roomCode || "").trim().toUpperCase();
      if (!/^[A-Z0-9-]{4,24}$/.test(room)) throw new ApiError("Invalid room code.");
      const { data, error } = await db.from("couple_submissions")
        .select("player_slot, player_name, answers, submitted_at")
        .eq("room_code", room).order("player_slot");
      if (error) throw error;
      if (!data || data.length < 2) return json({ ready: false, message: "The other player hasn't submitted yet." });
      return json({ ready: true, players: data });
    }

    if (action === "admin-list") {
      const authHeader = req.headers.get("Authorization") || "";
      const token = authHeader.replace(/^Bearer\s+/i, "");
      if (!token) throw new ApiError("Sign in required.", 401);
      const { data: userData, error: userError } = await db.auth.getUser(token);
      if (userError || !userData.user) throw new ApiError("Invalid session.", 401);
      const { data: admin, error: adminError } = await db.from("game_admins")
        .select("user_id").eq("user_id", userData.user.id).maybeSingle();
      if (adminError || !admin) throw new ApiError("Admin access denied.", 403);
      const { data, error } = await db.from("couple_submissions")
        .select("room_code, player_slot, player_name, answers, submitted_at")
        .order("submitted_at", { ascending: false });
      if (error) throw error;
      return json({ submissions: data });
    }

    // Truth or Dare multiplayer endpoints.
    if (action.startsWith("td_")) {
      const room = String(body.roomCode || "").trim().toUpperCase();
      const key = body.playerKey;
      if (!validRoom(room)) throw new ApiError("Enter a valid six-character room code.");
      if (!validKey(key)) throw new ApiError("This player session is invalid. Rejoin the room.");
      const keyHash = await hashKey(key);

      if (action === "td_create") {
        const maxPlayers = Number(body.maxPlayers);
        const name = cleanName(body.playerName);
        if (![2, 3, 4].includes(maxPlayers)) throw new ApiError("Choose a table size of 2, 3 or 4.");
        if (!name) throw new ApiError("Enter your player name first.");
        const state = {
          roomCode: room, maxPlayers, status: "waiting",
          players: [{ slot: 1, keyHash, name, avatar: cleanAvatar(body.avatar), hand: makeHand(), questionHand: [], score: 0 }],
          currentTurn: 1, turnNumber: 1, deck: makeDeck(), discard: [],
          questionDrawnAt: {}, activeChallenge: null, events: []
        };
        state.players[0].questionHand = makeQuestionHand(state);
        addEvent(state, name + " created a " + maxPlayers + "-seat table. Two Question cards and two Power cards are ready.");
        const { error } = await db.from("truth_dare_games")
          .insert({ room_code: room, max_players: maxPlayers, state, version: 1 });
        if (error) throw new ApiError(error.code === "23505" ? "That room code already exists. Create another room." : "Could not create the table.", error.code === "23505" ? 409 : 500);
        return json({ game: publicState(state, state.players[0], 1) });
      }

      const loadRoom = async () => {
        const { data, error } = await db.from("truth_dare_games").select("state,version").eq("room_code", room).maybeSingle();
        if (error) throw error;
        return data;
      };

      if (action === "td_join") {
        const initial = await loadRoom();
        if (!initial) return json({ notFound: true });
        if (!cleanName(body.playerName)) throw new ApiError("Enter your player name first.");
        let result: any;
        for (let attempt = 0; attempt < 5; attempt++) {
          const current = await loadRoom();
          if (!current) throw new ApiError("This table no longer exists.", 404);
          const state = current.state;
          ensureCardSetup(state);
          let player = state.players.find((p: any) => p.keyHash === keyHash);
          if (!player) {
            if (state.status !== "waiting") throw new ApiError("This table has already started.");
            if (state.players.length >= state.maxPlayers) throw new ApiError("This table is full.");
            const used = state.players.map((p: any) => p.slot);
            const slot = [1, 2, 3, 4].find((n) => !used.includes(n));
            player = { slot, keyHash, name: cleanName(body.playerName), avatar: cleanAvatar(body.avatar), hand: makeHand(), questionHand: makeQuestionHand(state), score: 0 };
            state.players.push(player);
            addEvent(state, player.name + " joined the table.");
          }
          const { data, error } = await db.from("truth_dare_games")
            .update({ state, version: current.version + 1, updated_at: new Date().toISOString() })
            .eq("room_code", room).eq("version", current.version).select("version").maybeSingle();
          if (error) throw error;
          if (data) { result = publicState(state, player, data.version); break; }
        }
        if (!result) throw new ApiError("The table changed at the same time. Tap join again.", 409);
        return json({ game: result });
      }

      if (action === "td_state" || action === "td_start" || action === "td_draw" || action === "td_question_draw" || action === "td_respond" || action === "td_kick" || action === "td_finish") {
        let result: any;
        for (let attempt = 0; attempt < 5; attempt++) {
          const current = await loadRoom();
          if (!current) throw new ApiError("This table no longer exists.", 404);
          const state = current.state;
          ensureCardSetup(state);
          const player = state.players.find((p: any) => p.keyHash === keyHash);
          if (!player) throw new ApiError("You are not a player at this table.", 403);

          if (action === "td_state") return json({ game: publicState(state, player, current.version) });

          if (action === "td_kick") {
            if (state.status !== "waiting") throw new ApiError("Players can only be removed from the lobby before the game starts.");
            if (player.slot !== 1) throw new ApiError("Only the host can remove a player.");
            const targetSlot = Number(body.targetSlot);
            if (!Number.isInteger(targetSlot) || targetSlot === 1) throw new ApiError("Choose a valid player to remove.");
            const targetIndex = state.players.findIndex((p: any) => p.slot === targetSlot);
            if (targetIndex < 0) throw new ApiError("That player is no longer in the lobby.");
            const removed = state.players.splice(targetIndex, 1)[0];
            addEvent(state, removed.name + " was removed from the lobby by the host.");
          }

          if (action === "td_finish") {
            if (player.slot !== 1) throw new ApiError("Only the host can end the game.");
            if (state.status !== "playing") throw new ApiError("The game is not currently running.");
            state.status = "finished";
            state.activeChallenge = null;
            addEvent(state, "The host ended the game. Final scores are ready!");
          }

          if (action === "td_start") {
            if (player.slot !== 1) throw new ApiError("Only the host can start the game.");
            if (state.status !== "waiting") return json({ game: publicState(state, player, current.version) });
            if (state.players.length < 2) throw new ApiError("At least two players must join before starting.");
            state.status = "playing";
            state.currentTurn = 1;
            addEvent(state, "The table started. " + state.players[0].name + " takes the first turn.");
          }

          if (action === "td_draw") {
            if (state.status !== "playing") throw new ApiError("The table has not started yet.");
            if (state.currentTurn !== player.slot) throw new ApiError("Wait for your turn.");
            if (state.activeChallenge) throw new ApiError("Resolve the current challenge first.");
            const targetSlot = Number(body.targetSlot);
            const target = state.players.find((p: any) => p.slot === targetSlot);
            const type = String(body.cardType || "");
            if (!target || target.slot === player.slot) throw new ApiError("Choose another player at the table.");
            if (!["truth", "dare"].includes(type)) throw new ApiError("Choose Question or Dare.");

            let card: any;
            let questionSlotIndex: number | null = null;
            let customQuestion = "";
            if (type === "truth") {
              questionSlotIndex = Number.isInteger(Number(body.questionSlot))
                ? Number(body.questionSlot)
                : player.questionHand.findIndex((slot: any) => !!slot);
              if (questionSlotIndex === null || questionSlotIndex < 0 || questionSlotIndex > 3) {
                throw new ApiError("Choose one of your four Question-card slots.");
              }
              card = player.questionHand[questionSlotIndex];
              if (!card) throw new ApiError("That Question-card slot is empty. Draw a card or choose another slot.");
              if (body.customQuestion !== undefined) {
                customQuestion = String(body.customQuestion || "").trim();
                if (customQuestion.length < 4) throw new ApiError("Write a question with at least four characters.");
                if (customQuestion.length > 300) throw new ApiError("Keep your question under 300 characters.");
              }
              player.questionHand[questionSlotIndex] = null;
            } else {
              let index = state.deck.findIndex((c: any) => c.type === "dare");
              if (index < 0) {
                const recycled = state.discard.filter((c: any) => c.type === "dare");
                state.discard = state.discard.filter((c: any) => c.type !== "dare");
                state.deck = shuffle([...state.deck, ...recycled]);
                index = state.deck.findIndex((c: any) => c.type === "dare");
              }
              if (index < 0) throw new ApiError("No Dare cards remain right now.");
              card = state.deck.splice(index, 1)[0];
            }

            state.activeChallenge = {
              cardId: card.id,
              type,
              text: customQuestion || card.text,
              sourceCard: card,
              questionSlotIndex,
              challengerSlot: player.slot,
              targetSlot,
              reboundUsed: false
            };
            addEvent(state, player.name + " played a " + (type === "truth" ? "QUESTION" : "DARE") + " on " + target.name + ".");
          }

          if (action === "td_question_draw") {
            if (state.status !== "playing") throw new ApiError("The table has not started yet.");
            if (state.currentTurn !== player.slot) throw new ApiError("Wait for your turn.");
            if (state.activeChallenge) throw new ApiError("Resolve the current challenge first.");
            if (Number((state.questionDrawnAt || {})[player.slot] || 0) === Number(state.turnNumber)) {
              throw new ApiError("You have already drawn a Question card this turn.");
            }
            const emptySlot = (player.questionHand || []).findIndex((card: any) => !card);
            if (emptySlot < 0) throw new ApiError("Your four Question-card slots are already full.");
            const card = drawQuestionCard(state);
            if (!card) throw new ApiError("No Question cards are available right now.");
            player.questionHand[emptySlot] = card;
            state.questionDrawnAt[player.slot] = state.turnNumber;
            addEvent(state, player.name + " drew a Question card.");
          }

          if (action === "td_respond") {
            if (state.status !== "playing" || !state.activeChallenge) throw new ApiError("There is no active challenge.");
            const challenge = state.activeChallenge;
            if (challenge.targetSlot !== player.slot) throw new ApiError("This challenge is not aimed at you.");
            const response = String(body.response || "");
            if (!["accept", "rebound", "deny"].includes(response)) throw new ApiError("Choose Accept, Rebound or Deny.");
            if (response === "rebound") {
              if (challenge.reboundUsed) throw new ApiError("This challenge has already been rebounded once.");
              const cardIndex = player.hand.indexOf("rebound");
              if (cardIndex < 0) throw new ApiError("You have no Rebound cards left.");
              player.hand.splice(cardIndex, 1);
              challenge.reboundUsed = true;
              challenge.targetSlot = challenge.challengerSlot;
              addEvent(state, player.name + " used REBOUND. The challenge went back!");
            } else if (response === "deny") {
              const cardIndex = player.hand.indexOf("deny");
              if (cardIndex < 0) throw new ApiError("You have no Deny cards left.");
              player.hand.splice(cardIndex, 1);
              state.discard.push(challenge.sourceCard || { id: challenge.cardId, type: challenge.type, text: challenge.text });
              if (challenge.type === "truth" && Number.isInteger(challenge.questionSlotIndex)) {
                const challenger = state.players.find((p: any) => p.slot === challenge.challengerSlot);
                if (challenger) challenger.questionHand[challenge.questionSlotIndex] = drawQuestionCard(state);
              }
              state.activeChallenge = null;
              state.currentTurn = nextSlot(state, challenge.challengerSlot);
              state.turnNumber += 1;
              addEvent(state, player.name + " used DENY. Challenge blocked.");
            } else {
              const answerText = String(body.answerText || "").trim().slice(0, 400);
              if (challenge.type === "truth" && !answerText) {
                throw new ApiError("Type your truth answer before submitting it.");
              }
              player.score += 1;
              state.discard.push(challenge.sourceCard || { id: challenge.cardId, type: challenge.type, text: challenge.text });
              if (challenge.type === "truth" && Number.isInteger(challenge.questionSlotIndex)) {
                const challenger = state.players.find((p: any) => p.slot === challenge.challengerSlot);
                if (challenger) challenger.questionHand[challenge.questionSlotIndex] = drawQuestionCard(state);
              }
              state.activeChallenge = null;
              state.currentTurn = nextSlot(state, challenge.challengerSlot);
              state.turnNumber += 1;
              addEvent(state, challenge.type === "truth"
                ? player.name + " answered the truth: “" + answerText + "” · +1 point!"
                : player.name + " completed the dare. +1 point!");
            }
          }

          const { data, error } = await db.from("truth_dare_games")
            .update({ state, version: current.version + 1, updated_at: new Date().toISOString() })
            .eq("room_code", room).eq("version", current.version).select("version").maybeSingle();
          if (error) throw error;
          if (data) { result = publicState(state, player, data.version); break; }
        }
        if (!result) throw new ApiError("Another move happened at the same time. Refreshing the table.", 409);
        return json({ game: result });
      }

      throw new ApiError("Unknown Truth or Dare action.");
    }

    return json({ error: "Unknown action." }, 400);
  } catch (error) {
    if (error instanceof ApiError) return json({ error: error.message }, error.status);
    return json({ error: "Something went wrong. Try again." }, 500);
  }
});