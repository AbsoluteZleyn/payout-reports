import React, { useState as use, useRef, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { intent as classify, faq, parse, issues, fee } from "./logic";

const paths = ["bot", "docs", "reports"],
  labels = ["Чат-бот", "PDF в Excel", "Отчёты"],
  initial = 2;
const cases = [
  [
    "Ответьте клиенту",
    "до звонка",
    "Бот мебельной студии подскажет сроки и условия замера. Если ответа нет, сохраните переписку для менеджера.",
    "Бот первой линии, FAQ и передача менеджеру",
    "https://www.upwork.com/freelance-jobs/apply/Receptionist-Chatbot-for-Customer-Questions-and-Lead-Capture_~022129826612570995442/",
    "В заказе требуются ответы по базе знаний, сбор контактов, история и передача диалога сотруднику. В демо можно менять ответы и экспортировать обращения. Для запуска нужны каналы связи, доступ к CRM и правила повторных касаний.",
    "Запрос за пределами базы передаётся человеку с полной историей.",
    "Чат на сайте",
    "Битрикс24",
    "Менеджер отдела продаж",
  ],
  [
    "Перенесите заявки",
    "из PDF в Excel",
    "Загрузите текстовые PDF по образцу или вставьте текст. Проверьте пропуски и повторные номера перед выгрузкой.",
    "Перенос анкет из PDF в таблицу",
    "https://freelance.ru/projects/raspoznavanie-dannih-pdf-anket-i-zapolnenie-excel-tablici-1664326.html",
    "Заказчику нужно находить данные в разных анкетах и сопоставлять их со строками Excel. Здесь приведён упрощённый пример с заявками на услуги. Обработка сканов и обновление существующей таблицы требуют отдельной настройки.",
    "Каждая заявка имеет уникальный номер, город и услугу. Нечитаемые документы выделены для проверки.",
    "Папка с PDF",
    "Реестр Excel",
    "Координатор",
  ],
  [
    "Сведите продажи",
    "за день",
    "Проверьте сделки и рассчитайте комиссию по каждому сотруднику. Пока остаются спорные строки, итоговый файл заблокирован.",
    "Подтверждение продаж и расчёт комиссий",
    "https://www.upwork.com/freelance-jobs/apply/Google-Apps-Scrips-Expert-for-automation-Commission-Tracker-Daily-Reports_~022109738230997630038/",
    "В заказе есть уникальные номера, подтверждение сделок и запрет отправки непроверенного отчёта. В демо один набор строк соответствует одному дню. Для запуска нужны источник продаж и расписание доставки отчёта.",
    "Непроверенные строки не входят в расчёт. При ошибке выгрузка блокируется.",
    "Выгрузка за день",
    "Excel и почта руководителя",
    "Руководитель продаж",
  ],
];
const money = (x) =>
  x.toLocaleString("ru-RU", { maximumFractionDigits: 2 }) + " ₽";
function download(name, txt) {
  let a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([txt], { type: "text/plain;charset=utf-8" }),
  );
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
async function excel(name, table, second = null) {
  let X = await import("xlsx"),
    wb = X.utils.book_new();
  for (let [i, t] of [table, second].entries()) {
    if (!t) continue;
    let ws = X.utils.aoa_to_sheet(t);
    ws["!cols"] = t[0].map((x, j) => ({
      wch: Math.min(68, Math.max(14, ...t.map((r) => String(r[j]).length + 3))),
    }));
    X.utils.book_append_sheet(wb, ws, i ? "Итоги" : "Данные");
  }
  X.writeFile(wb, name + ".xlsx");
}
const sample =
  "Заявка № 1042\nГород: Казань\nУслуга: Замер\n---\nЗаявка № 1043\nГород: Москва\nУслуга: Монтаж";
const day = [
  ["A01", "Анна", "45000", "5", true],
  ["A02", "Илья", "28000", "4", true],
  ["A03", "Анна", "18000", "5", false],
];
function Table({ sales }) {
  let [rows, update] = use(sales ? day : []),
    [text, write] = use(sample),
    [notice, note] = use(""),
    [busy, wait] = use(false);
  const heads = sales
      ? ["ID", "Сотрудник", "Сумма", "Ставка, %"]
      : ["ID", "Город", "Услуга"],
    errors = issues(rows, sales),
    good = rows.filter((_, i) => !errors[i]),
    sum = (a) => Math.round(a.reduce((n, r) => n + fee(r), 0) * 100) / 100;
  const results = Array.from(new Set(good.map((r) => r[1].trim()))).map((n) => [
    n,
    sum(good.filter((r) => r[1].trim() === n)),
  ]);
  function patch(i, j, v) {
    update(
      rows.map((r, x) =>
        x === i ? r.map((a, y) => (y === j ? v : y === 4 ? false : a)) : r,
      ),
    );
  }
  async function read(files) {
    wait(true);
    note("");
    try {
      if (sales) {
        let X = await import("xlsx"),
          book = X.read(await files[0].arrayBuffer()),
          table: any[] = X.utils.sheet_to_json(
            book.Sheets[book.SheetNames[0]],
            { header: 1, blankrows: false, defval: "" },
          );
        if (
          table.length < 2 ||
          table.length > 501 ||
          !heads.every((h, i) => h === String(table[0][i]).trim())
        )
          throw Error();
        update(
          table
            .slice(1)
            .map((r) => [
              ...heads.map((h, j) => String(r[j]).trim().replace(",", ".")),
              false,
            ]),
        );
        note("Загружено. Подтвердите сделки в новой таблице.");
      } else {
        let pdf = await import("pdfjs-dist");
        pdf.GlobalWorkerOptions.workerSrc = "./pdf.worker.min.mjs";
        let all = [],
          bad = [];
        for (let f of files) {
          try {
            let doc = await pdf.getDocument({
              data: await f.arrayBuffer(),
              isEvalSupported: false,
            }).promise;
            let str = "";
            for (let i = 1; i <= doc.numPages; i++) {
              let p = await doc.getPage(i),
                c = await p.getTextContent();
              str +=
                c.items
                  .map((a: any) => a.str + (a.hasEOL ? "\n" : " "))
                  .join("") + "\n";
            }
            await doc.destroy();
            let found = parse(str);
            if (!found.length || !found.some((r) => r.some(Boolean)))
              throw Error();
            all.push(...found);
          } catch {
            bad.push(f.name + " (строка " + (all.length + 1) + ")");
            all.push(["", "", ""]);
          }
        }
        update([...rows, ...all]);
        note(
          bad.length
            ? "Проверьте вручную · " + bad.join(", ")
            : "Добавлено строк · " + all.length,
        );
      }
    } catch {
      note("Не удалось прочитать файл. Сверьте формат с образцом.");
    } finally {
      wait(false);
    }
  }
  return (
    <>
      <div className="top">
        <b>{sales ? "Продажи за день" : "Реестр заявок"}</b>
        <span>
          {good.length} из {rows.length} готовы
        </span>
      </div>
      {!sales && (
        <>
          <textarea
            aria-label="Текст заявок"
            rows={6}
            value={text}
            onChange={(e) => write(e.target.value)}
          />
          <div className="chips">
            <button
              className="solid"
              disabled={busy || !text.trim()}
              onClick={() => {
                update(parse(text));
                note("Реестр сформирован заново из текста.");
              }}
            >
              Собрать реестр
            </button>
            <button
              onClick={() => {
                write(
                  sample + "\n---\nЗаявка № 1042\nГород: Уфа\nУслуга: Сборка",
                );
                update([]);
                note("");
              }}
            >
              Пример с дублем
            </button>
          </div>
        </>
      )}
      <div className="chips">
        <label className="upload">
          {busy ? "Читаю…" : sales ? "Заменить из XLSX" : "Добавить PDF"}
          <input
            type="file"
            disabled={busy}
            multiple={!sales}
            accept={sales ? ".xlsx" : ".pdf"}
            onChange={(e) => {
              if (e.target.files.length) read(Array.from(e.target.files));
              e.target.value = "";
            }}
          />
        </label>
        {sales && (
          <button
            onClick={() =>
              excel("Example", [heads, ...day.map((r) => r.slice(0, 4))])
            }
          >
            Образец XLSX ↓
          </button>
        )}
      </div>
      <small>
        {sales
          ? "Первый лист, до 500 продаж за один день. Ставка 5 означает 5%. Изменение строки сбрасывает проверку."
          : "Одна заявка на файл, подписи полей как в примере. Для сканов нужен OCR. Повторный разбор текста заменяет реестр."}
      </small>
      <p role="status">{notice}</p>
      <fieldset disabled={busy}>
        {rows.map((r, i) => (
          <div className="line" key={i}>
            <div className={"fields " + (sales ? "sales" : "")}>
              {heads.map((h, j) => (
                <label key={j}>
                  {h}
                  <input
                    aria-label={h + " " + (i + 1)}
                    value={r[j]}
                    onChange={(e) =>
                      patch(
                        i,
                        j,
                        sales && j >= 2
                          ? e.target.value.replace(",", ".")
                          : e.target.value,
                      )
                    }
                  />
                </label>
              ))}
            </div>
            <div className="check">
              {sales && (
                <label>
                  <input
                    type="checkbox"
                    checked={r[4]}
                    onChange={(e) => patch(i, 4, e.target.checked)}
                  />{" "}
                  Проверено
                </label>
              )}
              <span className={errors[i] ? "error" : ""}>
                {errors[i] || (sales ? money(fee(r)) : "Готово")}
              </span>
              <button
                aria-label={"Удалить строку " + (i + 1)}
                onClick={() => update(rows.filter((_, j) => j !== i))}
              >
                ×
              </button>
            </div>
          </div>
        ))}
      </fieldset>
      <button
        disabled={busy}
        onClick={() =>
          update([...rows, sales ? ["", "", "", "5", false] : ["", "", ""]])
        }
      >
        + Строка
      </button>
      {sales && (
        <>
          <h3>Комиссия · {money(sum(good))}</h3>
          {results.map(([n, v]) => (
            <p key={n}>
              {n} · {money(v)}
            </p>
          ))}
        </>
      )}
      {errors.some(Boolean) && (
        <p className="error">До выгрузки исправьте или подтвердите строки.</p>
      )}
      <button
        className="solid wide"
        disabled={busy || !rows.length || errors.some(Boolean)}
        onClick={() =>
          excel(
            sales ? "Sales" : "Requests",
            sales
              ? [
                  [...heads, "Комиссия"],
                  ...rows.map((r) => [r[0], r[1], +r[2], +r[3], fee(r)]),
                ]
              : [heads, ...rows],
            sales
              ? [["Сотрудник", "К выплате"], ...results, ["Итого", sum(good)]]
              : null,
          )
        }
      >
        Скачать {sales ? "отчёт" : "реестр"} XLSX ↓
      </button>
    </>
  );
}
function Brief({ i }) {
  let c = cases[i],
    [a, set] = use([30, 5, 1, 22]),
    hr = Math.round((a[0] * (a[1] - a[2]) * a[3]) / 6) / 10;
  return (
    <section id="brief">
      <div>
        <small>Пилот / {labels[i]}</small>
        <h2>Сколько времени освободится?</h2>
        <p>
          Подставьте свой объём. Из времени ручной работы вычитаем время
          проверки и умножаем разницу на число операций и рабочих дней.
        </p>
        <div className="pair">
          {[
            "Операций в день",
            "Минут на операцию",
            "Минут на проверку",
            "Дней в месяц",
          ].map((n, j) => (
            <label key={j}>
              {n}
              <input
                type="number"
                min="0"
                max={j === 3 ? 31 : 100000}
                step={j === 1 || j === 2 ? 0.1 : 1}
                value={a[j]}
                onChange={(e) =>
                  set(a.map((x, z) => (j === z ? e.target.value : x)))
                }
              />
            </label>
          ))}
        </div>
        <h3>
          {hr < 0 ? "Дополнительное время" : "Возможная экономия"} ·{" "}
          {Math.abs(hr)} ч/мес.
        </h3>
        <small>Оценка по вашим вводным, без времени внедрения.</small>
      </div>
      <form
        className="panel"
        onSubmit={(e) => {
          e.preventDefault();
          download(
            "Brief-" + paths[i] + ".txt",
            [
              "Бриф / " + labels[i],
              ...Array.from(
                new FormData(e.currentTarget),
                ([n, v]) => n + " · " + v,
              ),
              "Операций в день, минут вручную, минут проверки, дней в месяц · " +
                a.join(" / "),
              "Экономия часов в месяц · " + hr,
              "Перед запуском согласовать тестовую выборку, доступы, защиту от повторов, журнал ошибок и способ уведомления.",
            ].join("\n\n"),
          );
        }}
      >
        <h3>Бриф на автоматизацию</h3>
        {[
          "Откуда поступают данные",
          "Куда передать результат",
          "Кто разбирает ошибки",
          "Критерий приёмки",
        ].map((n, j) => (
          <label key={j}>
            {n}
            {j === 3 ? (
              <textarea required name={n} rows={3} defaultValue={c[6]} />
            ) : (
              <input required name={n} defaultValue={c[j + 7]} />
            )}
          </label>
        ))}
        <label>
          Исключения и пожелания
          <textarea
            name="Исключения"
            placeholder="Например, передавать срочные запросы сразу"
          />
        </label>
        <button
          className="solid wide"
          disabled={a.some(
            (x, j) =>
              x === "" ||
              x < 0 ||
              x > (j === 3 ? 31 : 100000) ||
              ((j === 0 || j === 3) && !Number.isInteger(+x)),
          )}
        >
          Скачать бриф ↓
        </button>
      </form>
    </section>
  );
}
function App() {
  const [i, choose] = use(initial),
    c = cases[i];

  return (
    <>
      <header>
        <a href="#root" className="logo">
          <svg width="35" height="32" viewBox="0 0 35 32" fill="#3349ee">
            <path d="M0 2H10L21 30H11ZM17 2H34L24 25Z" />
          </svg>
          VELAR
        </a>
        <a href="#root">Наверх</a>
        <a href="#brief">Составить бриф ↗</a>
      </header>
      <main>
        <section className="show">
          <div className="intro">
            <small>
              <i /> Автоматизация бизнеса / 0{i + 1}
            </small>
            <h1>
              {c[0]} <em>{c[1]}</em>
            </h1>
            <p>{c[2]}</p>
            <a className="solid" href="#demo">
              Попробовать демо ↓
            </a>
            <a className="link" href="#brief">
              Рассчитать экономию
            </a>
            <div className="flow">
              <b>{["01 / Вопрос", "01 / Файл", "01 / Продажи"][i]}</b>
              <span>→</span>
              <b>{["Поиск", "Проверка", "Расчёт"][i]}</b>
              <span>→</span>
              <b>{["Карточка", "Excel", "Сводка"][i]}</b>
            </div>
          </div>
          <div id="demo">
            <div className="panel">
              <Table sales />
            </div>
            <small>
              Демо в браузере. Вводите тестовые данные. При перезагрузке они
              сбросятся.
            </small>
          </div>
        </section>
        <Brief key={i} i={i} />
      </main>
      <footer>
        <a href="#root">Наверх</a>
        <a href="#brief">Подготовить бриф</a>
      </footer>
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
