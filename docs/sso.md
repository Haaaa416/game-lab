# 用你的系統登入摸魚研究所（SSO）

```text
使用者在你的系統按「摸魚研究所」
  → 你的系統確認他已經登入，簽一張 60 秒的通行證
  → 轉到 遊戲網址/sso?token=通行證
  → 遊戲驗證後登入，進度跟著帳號走
```

遊戲不會碰到密碼，只會收到帳號編號和名字。

**GitHub Pages 不能用 SSO**，因為它沒有伺服器。要用 Docker 或 `npm start` 跑起來。

## 1. 遊戲這邊

產生一組密鑰（兩邊要填一樣的）：

```sh
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

把 `.env.example` 複製成 `.env`，填這幾行，再執行 `docker compose up -d --build`：

```sh
SSO_SECRET=剛剛產生的密鑰
SSO_LOGIN_URL=https://你的系統/sso/moyu
SSO_NAME=BML實驗室管理系統
SSO_REQUIRED=true
```

`SSO_REQUIRED=true` 代表一定要登入才能玩；留白則是訪客也能玩，右上角會多一個「登入」。

先不用改你的系統，也可以測試：執行 `npm run sso-link -- jia 小安`，把印出來的網址在 60 秒內打開。用 Docker 的話是 `docker compose exec moyu-lab node server/sso-link.js jia 小安`。

## 2. 你的系統這邊

加一個網址 `/sso/moyu`，**必須在伺服器端**做這三件事：

1. 確認使用者已登入；沒有就轉到自己的登入頁，登入後再回到這個網址。
2. 用密鑰簽一張 JWT（HS256）。
3. 轉址到 `遊戲網址/sso?token=…`。

通行證的欄位：

| 欄位 | 必填 | 內容 |
| --- | --- | --- |
| `sub` | 是 | 使用者的固定編號。用資料庫 id，不要用會改的名字；換了就會變成另一個帳號 |
| `aud` | 是 | 固定是 `moyu-lab` |
| `exp` | 是 | 到期時間（秒），建議現在 + 60，最多五分鐘 |
| `jti` | 是 | 每次都不同的隨機字串，每張只能用一次 |
| `name` | 否 | 顯示的名字，取前 12 個字 |
| `iss` | 否 | 有設定 `SSO_ISSUER` 時要一樣 |

然後在選單放一個連到 `/sso/moyu` 的按鈕，建議開新分頁：

```html
<a href="/sso/moyu" target="_blank" rel="noopener">摸魚研究所</a>
```

### Node.js（Express）

```js
import jwt from 'jsonwebtoken';
import { randomUUID } from 'node:crypto';

app.get('/sso/moyu', requireLogin, (req, res) => {
  const token = jwt.sign({ name: req.user.name }, process.env.MOYU_SSO_SECRET, {
    algorithm: 'HS256', subject: String(req.user.id), audience: 'moyu-lab', expiresIn: 60, jwtid: randomUUID(),
  });
  res.redirect(`${process.env.MOYU_URL}/sso?token=${token}`);
});
```

### Python（Flask；Django、FastAPI 只要換掉外層）

```python
import os, time, uuid, jwt  # pip install PyJWT

@app.get("/sso/moyu")
@login_required
def sso_moyu():
    token = jwt.encode({
        "sub": str(current_user.id), "name": current_user.name,
        "aud": "moyu-lab", "exp": int(time.time()) + 60, "jti": uuid.uuid4().hex,
    }, os.environ["MOYU_SSO_SECRET"], algorithm="HS256")
    return redirect(f"{os.environ['MOYU_URL']}/sso?token={token}")
```

### PHP（不用裝套件）

```php
$b64 = fn($s) => rtrim(strtr(base64_encode($s), '+/', '-_'), '=');
$head = $b64(json_encode(['alg' => 'HS256', 'typ' => 'JWT']));
$body = $b64(json_encode(['sub' => (string) $user['id'], 'name' => $user['name'], 'aud' => 'moyu-lab', 'exp' => time() + 60, 'jti' => bin2hex(random_bytes(16))]));
$sign = $b64(hash_hmac('sha256', "$head.$body", getenv('MOYU_SSO_SECRET'), true));
header('Location: ' . getenv('MOYU_URL') . "/sso?token=$head.$body.$sign");
exit;
```

你的系統如果只有前端（例如 React + Firebase），要把這段放在雲端函式裡。**密鑰不能出現在網頁程式碼裡**，不然任何人都能冒充別人。

## 注意事項

- 密鑰放在兩邊的環境變數，不要放上 GitHub，也不要貼到聊天室。外洩時兩邊一起換掉，所有人會需要重新登入，進度不會不見。
- 正式使用請走 HTTPS。前面有反向代理時，要帶 `X-Forwarded-Proto: https`，cookie 才會加上 Secure。
- 兩台主機的時間要準，差超過 30 秒會被當成過期。
- 想嵌在 iframe 裡，要填 `SSO_FRAME_ORIGIN`，而且兩邊都要 HTTPS。有些瀏覽器還是會擋，所以建議開新分頁。
- 在你的系統登出，不會同時登出遊戲。登入一次預設可以玩 12 小時，用 `SSO_HOURS` 調整。
- 進度存在 `/data/users/`，檔名是編號的雜湊，更新不會動到。

## 遇到問題

| 看到什麼 | 原因 |
| --- | --- |
| 登入連結不正確 | 密鑰兩邊不一樣，或 `aud`、`sub`、`jti` 沒填 |
| 登入連結過期或用過了 | 超過 60 秒、重新整理了 `/sso` 那一頁，或主機時間不準 |
| 瀏覽器擋住了 cookie | 嵌在 iframe 裡，改成開新分頁 |
| 換成另一個人的進度 | 兩個人的 `sub` 一樣 |
