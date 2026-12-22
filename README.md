# Payout | Sales commissions

[Live demo / Открыть демо](https://velar-trio-lab.vshu2025.chatgpt.site/reports/)



A pending sale changes the payout total.

**Try it**  Verify the third sale. Commission goes from ₽3,370 to ₽4,270 and unlocks the export.

**Scope**  One day of sales, no actual payouts. 

**Built with**  React · TypeScript · Excel · React · TypeScript

## Run locally

Node.js 24 and Python 3.11+. The demo uses Russian UI and fictional data.

```sh
npm ci
npm run build
npm test
python -m http.server 8080 --directory dist
```

Open http://localhost:8080. Publish the contents of dist on a static host. Keep private credentials outside the web build.

## Комиссии отдела продаж

Одна непроверенная сделка меняет сумму выплаты.

Подтвердите третью продажу. Комиссия вырастет с 3 370 до 4 270 ₽, откроется выгрузка отчёта.

Расчёт за один день. Выплат и автоматической отправки нет. Данные демонстрационные. Для локального запуска выполните команды выше.
