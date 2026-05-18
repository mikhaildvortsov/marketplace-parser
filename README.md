# TenderHack SPB Backend

Backend-демо для поиска по маркетплейсам (без UI).

## Что делает

- Нормализует поисковые запросы
- Обращается к четырем источникам: Wildberries, Ozon, Яндекс Маркет и OLDI (Рунет)
- Удаляет дубли офферов
- Строит базовую ценовую сводку
- Показывает счетчики по источникам в JSON-ответе и в CLI-выводе
- Возвращает частичный результат, если один из источников недоступен
- Переходит на детерминированные фикстуры, если live-запросы блокируются
- Для 4-го источника не нужны ключи: `oldi.ru` отдает публичную выдачу, адаптер берет top-10 результатов поиска и затем собирает цены с найденных страниц

## Запуск

```bash
node src/cli.js "айфон 15"
npm run demo
npm run demo:json
npm run demo:schema
```

## Флаги CLI

- `--json` - вывести сырой JSON
- `--schema` - вывести универсальную JSON-схему с top-10 офферами
- `--verbose` - вывести подробности выполнения по источникам
- `--limit N` - ограничить количество офферов в результате
- `--out file` - записать JSON-результат в файл
- `--sources a,b` - ограничить поиск конкретными источниками
- `Per source` в CLI-выводе показывает офферы после дедупликации и применения `--limit`

## Примеры

```bash
node src/cli.js "айфон 15" --limit 3 --verbose
node src/cli.js "ноутбук asus" --json --sources wildberries,ozon
node src/cli.js "наушники" --out result.json
node src/cli.js "кофемашина" --schema --limit 10 --sources oldi
```

## Тесты

```bash
node --test
```

## Парсинг PDF в JSON

```bash
npm run pdf:ingest -- "/Users/dvortsovmikhail/Downloads/Telegram Desktop/Реестр_товаров.pdf" "/Users/dvortsovmikhail/Downloads/Telegram Desktop/НМЦК_Обоснование.pdf" --out procurement.json
```

Команда сохраняет массив JSON-объектов с:
- сырым текстом по страницам
- распознанным типом документа
- извлечёнными позициями, источниками цен и расчётом НМЦК там, где структура узнаётся
- fallback-данными для дальнейшей нейросетевой обработки, если структура не распознана

## Playwright-утилита для карточек

```bash
python3 -m pip install playwright
python3 -m playwright install chromium
npm run playwright:collect -- "https://example.com"
```

Скрипт открывает страницу, использует заданный User-Agent и печатает текст из элементов `.product-card`.

## Примечания

- В этой среде live-страницы маркетплейсов могут блокироваться или отдавать captcha.
- В этом случае CLI возвращает fallback-результаты и не роняет весь поиск.

## Полная проверка системы (команды)

### 1) Установка и запуск token-provider

```bash
cd /Users/dvortsovmikhail/Documents/tenderhack_spb
npm i
npx playwright install chromium
WB_BROWSER_HEADLESS=0 WB_TOKEN_PROVIDER_PORT=7071 WB_TOKEN_PROVIDER_HOST=127.0.0.1 npm run wb:token-provider
```

### 2) Проверка service endpoint-ов provider (во втором терминале)

```bash
curl -sS http://127.0.0.1:7071/health
curl -sS -X POST http://127.0.0.1:7071/refresh
curl -sS http://127.0.0.1:7071/token
```

### 3) Прогон backend через provider

```bash
cd /Users/dvortsovmikhail/Documents/tenderhack_spb
WB_AUTH_PROVIDER_URL=http://127.0.0.1:7071/token node src/cli.js "iphone 15" --json --sources wildberries --limit 2
```

### 4) Диагностика прямого доступа к WB endpoint-ам

```bash
curl -sS -D - 'https://www.wildberries.ru/webapi/search/data?query=iphone%2015' -o /tmp/wb_search_body.html
head -n 30 /tmp/wb_search_body.html
curl -sS -D - 'https://card.wb.ru/cards/v1/detail?appType=1&curr=rub&dest=-1257786&spp=30&nm=178601980' -o /tmp/wb_card_body.json
head -n 30 /tmp/wb_card_body.json
```

### 5) Запуск тестов

```bash
node --test
```
