export const faq = [
  [
    "Сколько стоит замер?",
    "Цена выезда стоимость замера сколько стоит замер платный бесплатно замерщик",
    "В пределах города замер бесплатный. Для выезда за город менеджер уточнит стоимость по адресу.",
  ],
  [
    "Как быстро сделаете кухню?",
    "Сроки изготовления кухни долго ждать когда готова кухня сколько времени занимает производство",
    "Изготовление занимает от 25 до 35 рабочих дней после утверждения проекта.",
  ],
  [
    "Как записаться на замер?",
    "Хочу записаться запись вызвать мастера заказать замер оставлю заявку",
    "Укажите удобный день и контакт в карточке под чатом. Точное время согласует менеджер.",
  ],
  [
    "Какая гарантия?",
    "Гарантия гарантийный срок на мебель",
    "Гарантия на корпусную мебель составляет два года.",
  ],
  [
    "Как проходит оплата?",
    "Оплата платить предоплата аванс платеж",
    "После согласования проекта вносится 50%. Остаток оплачивается перед доставкой.",
  ],
];
function tokens(s) {
  return new Set(
    s
      .toLowerCase()
      .replaceAll("ё", "е")
      .match(/[а-яa-z0-9]+/g)
      ?.filter(
        (w) =>
          w.length > 2 &&
          ![
            "как",
            "что",
            "мне",
            "для",
            "вас",
            "есть",
            "хочу",
            "можно",
            "сколько",
            "подскажите",
            "здравствуйте",
          ].includes(w),
      )
      .map((w) => w.slice(0, 5)) || [],
  );
}
export function classify(s, db) {
  let a = tokens(s);
  if (
    /человек|менеджер|оператор|жалоб|возврат|отмен|скидк|неустойк|претензи/i.test(
      s,
    )
  )
    return -1;
  let scores = db
    .map(([q, t, b], i) => {
      let set = tokens(q + " " + t),
        hits = [...a].filter((x) => set.has(x)).length;
      return { i, n: b.trim() ? hits : 0 };
    })
    .sort((a, b) => b.n - a.n);
  return scores[0].n > scores[1].n && scores[0].n >= a.size * 0.5
    ? scores[0].i
    : -1;
}
export function parse(s) {
  return s
    .split(/\n\s*---+\s*\n|\n(?=\s*(?:Заявка|Номер|ID)\s*[:№#])/i)
    .filter((x) => x.trim())
    .map((part) => {
      let row = ["", "", ""];
      for (let match of part.matchAll(
        /(номер|заявка|id|город|услуга)\s*[:№#]\s*(.*?)(?=\s+(?:номер|заявка|id|город|услуга)\s*[:№#]|[;\n]|$)/gi,
      )) {
        let k = match[1].toLowerCase();
        row[k === "город" ? 1 : k === "услуга" ? 2 : 0] = match[2].trim();
      }
      return row;
    });
}
export function issues(rows, sales = false) {
  const ids = rows.map((r) => String(r[0]).trim().toUpperCase());
  return rows.map((r, i) =>
    !r.slice(0, sales ? 4 : 3).every((x) => String(x).trim())
      ? "Заполните поля"
      : ids.indexOf(ids[i]) !== ids.lastIndexOf(ids[i])
        ? "Повтор ID"
        : sales &&
            (!/^\d{1,10}(\.\d{1,2})?$/.test(r[2]) ||
              +r[2] <= 0 ||
              !/^\d{1,3}(\.\d{1,2})?$/.test(r[3]) ||
              +r[3] > 100)
          ? "Проверьте числа"
          : sales && !r[4]
            ? "Ждёт проверки"
            : "",
  );
}
export const fee = (r) => Math.round(Number(r[2]) * Number(r[3]) + 1e-7) / 100;
// Nearest-neighbour intent classifier, TF-IDF over character trigrams.
export function intent(q, db) {
  if (
    /человек|менеджер|оператор|жалоб|возврат|отмен|скидк|неустойк|претензи/i.test(
      q,
    )
  )
    return -1;
  const norm = (s) =>
    s
      .toLowerCase()
      .replaceAll("ё", "е")
      .replace(/[^a-zа-я0-9]+/g, " ")
      .trim();
  const samples = db.flatMap(([title, keys, answer, examples], id) =>
    answer.trim()
      ? [title, ...(examples || "").split("\n")]
          .map(norm)
          .filter(Boolean)
          .map((s) => ({ id, s }))
      : [],
  );
  if (!norm(q) || !samples.length) return -1;
  function grams(t) {
    let z = new Map();
    for (let word of t.split(" ")) {
      if (word.length < 3) continue;
      let w = " " + word + " ";
      for (let i = 0; i < w.length - 2; i++) {
        let g = w.slice(i, i + 3);
        z.set(g, (z.get(g) || 0) + 1);
      }
    }
    return z;
  }
  let docs = samples.map((x) => grams(x.s)),
    df = new Map();
  for (let d of docs) for (let g of d.keys()) df.set(g, (df.get(g) || 0) + 1);
  function tfidf(d) {
    let v = new Map(),
      l = 0;
    for (let [g, n] of d) {
      let x = n * (1 + Math.log((1 + docs.length) / (1 + (df.get(g) || 0))));
      l += x * x;
      v.set(g, x);
    }
    for (let [g, x] of v) v.set(g, x / Math.sqrt(l || 1));
    return v;
  }
  let a = tfidf(grams(norm(q))),
    scores = db.map(() => 0);
  docs.forEach((d, i) => {
    let b = tfidf(d),
      v = 0;
    for (let [g, x] of a) v += x * (b.get(g) || 0);
    let j = samples[i].id;
    scores[j] = Math.max(scores[j], v);
  });
  let rank = scores.map((n, j) => ({ n, j })).sort((a, b) => b.n - a.n);
  if (rank[0].n > 0.62) return rank[0].n - rank[1].n > 0.1 ? rank[0].j : -1;
  return classify(q, db);
}
