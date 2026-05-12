# crypto.ts - 暗号化モジュール

**ファイル**: `src/background/crypto.ts`

AES-256-GCM暗号化とPBKDF2鍵導出を提供する。Web Crypto APIを使用し、外部依存なし。

## 定数

| 定数 | 値 | 説明 |
|------|------|------|
| `PBKDF2_ITERATIONS` | 100,000 | 鍵導出の反復回数 |
| `SALT_LENGTH` | 16バイト | ソルトの長さ |
| `IV_LENGTH` | 12バイト | 初期化ベクトルの長さ |
| `KEY_LENGTH` | 256ビット | AES鍵の長さ |

## 型定義

### `EncryptedData`
暗号化結果を格納する構造体。全フィールドBase64エンコード済み。

| フィールド | 型 | 説明 |
|---|---|---|
| `ciphertext` | `string` | 暗号文（Base64） |
| `iv` | `string` | 初期化ベクトル（Base64） |
| `salt` | `string` | ソルト（Base64） |

## 関数一覧

### `generateSalt(): Uint8Array`
- **インプット**: なし
- **アウトプット**: 16バイトのランダムなソルト
- **説明**: `crypto.getRandomValues`で暗号学的に安全なソルトを生成する。

### `deriveKey(password, salt): Promise<CryptoKey>`
- **インプット**: `password: string` - パスワード文字列、`salt: Uint8Array` - ソルト
- **アウトプット**: AES-GCM用の`CryptoKey`
- **説明**: PBKDF2（SHA-256、100,000回反復）でパスワードからAES-256-GCM暗号鍵を導出する。

### `encrypt(data, key): Promise<EncryptedData>`
- **インプット**: `data: string` - 平文、`key: CryptoKey` - 暗号鍵
- **アウトプット**: `EncryptedData` - 暗号化データ（ciphertext, iv, salt）
- **説明**: AES-256-GCMで文字列を暗号化する。IVとソルトは毎回ランダム生成。

### `decrypt(encryptedData, key): Promise<string>`
- **インプット**: `encryptedData: EncryptedData` - 暗号化データ、`key: CryptoKey` - 暗号鍵
- **アウトプット**: 復号された平文文字列
- **説明**: AES-256-GCMで暗号データを復号する。

### `hashPassword(password): Promise<string>`
- **インプット**: `password: string` - パスワード文字列
- **アウトプット**: SHA-256ハッシュ値（Base64）
- **説明**: パスワードをSHA-256でハッシュ化する。マスターパスワードの検証用。

### `encryptWithPassword(data, password): Promise<EncryptedData>`
- **インプット**: `data: string` - 平文、`password: string` - パスワード
- **アウトプット**: `EncryptedData` - 暗号化データ
- **説明**: パスワードから鍵を導出し、データを暗号化するワンステップ関数。

### `decryptWithPassword(encryptedData, password): Promise<string>`
- **インプット**: `encryptedData: EncryptedData` - 暗号化データ、`password: string` - パスワード
- **アウトプット**: 復号された平文文字列
- **説明**: パスワードから鍵を導出し、データを復号するワンステップ関数。

## 内部ヘルパー（非公開）

- `arrayBufferToBase64(buffer)`: ArrayBufferをBase64文字列に変換
- `base64ToArrayBuffer(base64)`: Base64文字列をArrayBufferに変換
- `generateIV()`: 12バイトのランダムIVを生成
