# master-password.ts - マスターパスワード管理

**ファイル**: `src/background/master-password.ts`

マスターパスワードのセットアップ、ロック/アンロック、自動ロック、鍵ライフサイクルを管理する。

## 定数

| 定数 | 値 | 説明 |
|------|------|------|
| `AUTO_LOCK_MS` | 300,000ms (5分) | 自動ロックまでの時間 |
| `VERIFY_PHRASE` | `"autoform-ai-verify"` | パスワード検証用フレーズ |

## ストレージキー

| キー | 格納内容 |
|------|------|
| `masterPasswordHash` | パスワードのSHA-256ハッシュ |
| `masterPasswordSalt` | 鍵導出用ソルト（Base64） |
| `masterPasswordVerify` | 検証フレーズの暗号化データ |

## インターフェース

### `MasterPasswordManager`
ファクトリ関数 `createMasterPasswordManager(storage)` で生成する。

## 関数一覧

### `createMasterPasswordManager(storage): MasterPasswordManager`
- **インプット**: `storage: StorageAPI` - ストレージAPI
- **アウトプット**: `MasterPasswordManager` インスタンス
- **説明**: マスターパスワード管理オブジェクトを生成する。内部で状態（CryptoKey、タイマー）を保持。

### `setupMasterPassword(password): Promise<void>`
- **インプット**: `password: string` - 新しいマスターパスワード
- **アウトプット**: なし
- **説明**: 初回セットアップ。パスワードハッシュ、検証用暗号データ、ソルトをストレージに保存し、CryptoKeyを導出してメモリに保持。自動ロックタイマーを開始する。

### `unlock(password): Promise<boolean>`
- **インプット**: `password: string` - マスターパスワード
- **アウトプット**: `true` = アンロック成功、`false` = 失敗
- **説明**: 3段階の検証を行う。(1) SHA-256ハッシュ照合、(2) 検証フレーズの復号確認、(3) ソルト取得と鍵導出。成功時に自動ロックタイマーを開始。

### `lock(): void`
- **インプット**: なし
- **アウトプット**: なし
- **説明**: メモリ上のCryptoKeyを破棄し、自動ロックタイマーをクリアする。

### `isLocked(): boolean`
- **インプット**: なし
- **アウトプット**: `true` = ロック中、`false` = アンロック中
- **説明**: 現在のロック状態を返す。CryptoKeyがnullかどうかで判定。

### `isSetup(): Promise<boolean>`
- **インプット**: なし
- **アウトプット**: `true` = セットアップ済み
- **説明**: マスターパスワードが設定済みかを確認する。ストレージにハッシュが存在するかで判定。

### `getKey(): CryptoKey`
- **インプット**: なし
- **アウトプット**: 現在のCryptoKey
- **説明**: アンロック中の暗号鍵を取得する。ロック中に呼ぶとエラーをスローする。

### `changeMasterPassword(currentPassword, newPassword): Promise<boolean>`
- **インプット**: `currentPassword: string` - 現在のパスワード、`newPassword: string` - 新しいパスワード
- **アウトプット**: `true` = 変更成功、`false` = 現在のパスワードが不正
- **説明**: 現在のパスワードで認証後、ロックしてから新しいパスワードで再セットアップする。

### `resetAutoLockTimer(): void`
- **インプット**: なし
- **アウトプット**: なし
- **説明**: 自動ロックタイマーをリセットする。ユーザー操作時に呼び出し、ロック延長に使用。
