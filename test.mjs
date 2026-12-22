import { parse, issues, fee, intent as classify, faq } from "./logic.ts";
import assert from "node:assert/strict";
import X from "xlsx";
for (const [q, n] of [
  ["Сколько стоит замер?", 0],
  ["Сроки изготовления?", 1],
  ["Есть скидки?", -1],
  ["Как записаться на замер?", 2],
  ["Можно на луну?", -1],
  ["оператор", -1],
])
  assert.equal(classify(q, faq), n, q);
const sample =
  "Заявка № 1042\nГород: Казань\nУслуга: Замер\n---\nЗаявка № 1043\nГород: Москва\nУслуга: Монтаж";
let rows = parse(sample);
assert.deepEqual(rows, [
  ["1042", "Казань", "Замер"],
  ["1043", "Москва", "Монтаж"],
]);
assert.deepEqual(issues([...rows, rows[0]]), ["Повтор ID", "", "Повтор ID"]);
assert.equal(issues([["1", "", "Замер"]])[0], "Заполните поля");
let a = [
  ["A01", "Анна", "45000", "5", true],
  ["A02", "Илья", "28000", "4", true],
  ["A03", "Анна", "18000", "5", false],
];
let sum = () =>
  a.filter((r, i) => !issues(a, true)[i]).reduce((s, r) => s + fee(r), 0);
assert.equal(sum(), 3370);
a[2][4] = true;
assert.equal(sum(), 4270);
for (let t of [rows, a]) {
  let w = X.utils.book_new();
  X.utils.book_append_sheet(w, X.utils.aoa_to_sheet(t), "Данные");
  let wb = X.read(X.write(w, { bookType: "xlsx", type: "buffer" }));
  assert.deepEqual(
    X.utils.sheet_to_json(wb.Sheets["Данные"], { header: 1 }),
    t,
  );
}
console.log("OK");
assert.equal(
  classify(
    "Когда привезут мой заказ?",
    faq.map((r, i) => (i === 1 ? [...r, "Когда привезут мой заказ?"] : r)),
  ),
  1,
);
