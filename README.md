## KodBank Demo App

Simple banking-style demo showing:

- **User registration** with `uid`, `uname`, `password`, `email`, `phone`, `role` (only `customer`) and **default balance of 100000**.
- **Login** with username/password, **JWT generation** (username as subject, role as claim, HS256 signature).
- **JWT storage** in a `UserToken` table and as a **HTTP-only cookie**.
- **Protected "check balance" endpoint** that validates the JWT, extracts the username, fetches the balance from `KodUser`, and returns it.
- **User dashboard UI** with a **"Check balance"** button and a **party-popper style confetti animation** when showing the balance.

### 1. Install dependencies

From `c:\Kodbank`:

```bash
npm install
```

### 2. Run the server

```bash
npm start
```

The app will start on `http://localhost:3000`.

### 3. Flow

1. **Register** at `http://localhost:3000/register.html`
   - Fill all fields (`uid`, `uname`, `password`, `email`, `phone`, role fixed to `customer`).
   - User is saved in `KodUser` with an initial `balance` of `100000`.
   - On success, you are **redirected to the login page**.
2. **Login** at `http://localhost:3000/login.html`
   - Enter your `uname` and `password`.
   - Backend validates credentials:
     - If valid, it creates a JWT with:
       - `sub` = username
       - `role` = user role (`customer`)
       - algorithm: HS256
     - Token is stored in the `UserToken` table and set as an `auth_token` cookie.
     - Client is **redirected to `dashboard.html`**.
3. **Check balance** on the dashboard
   - Click **"Check balance"**.
   - Frontend calls `GET /api/balance` with the cookie (JWT).
   - Backend:
     - Verifies and validates the JWT.
     - Extracts `sub` (username) from the token.
     - Fetches `balance` from `KodUser` for that username.
     - Sends `{ balance }` back to the client.
   - UI shows: `Your balance is: ₹ <amount>` with a confetti / party-popper style background animation.

### 4. Configuration

- **JWT secret**:
  - Default: hard-coded `super-secret-kodbank-key` in `server.js`.
  - Override in production by setting the `JWT_SECRET` environment variable.

