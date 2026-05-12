# profile.ts - プロファイルCRUD

**ファイル**: `src/background/profile.ts`

プロファイルの作成・取得・更新・削除・一覧・デフォルト設定・ドメイン別取得を提供する。全データは暗号化して保存し、読み取り時に復号する。

## ストレージ構造

| キー | 内容 |
|------|------|
| `profiles:{id}` | 暗号化されたプロファイルデータ（`EncryptedData`） |
| `profileIndex` | プロファイル索引（id, name, isDefault, domainBindings）非暗号化 |
| `defaultProfileId` | デフォルトプロファイルのID |

## インターフェース

### `ProfileManager`
ファクトリ関数 `createProfileManager(storage, masterPassword)` で生成する。

### `ProfileIndex`（内部型）

| フィールド | 型 | 説明 |
|---|---|---|
| `id` | `string` | プロファイルID |
| `name` | `string` | 表示名 |
| `isDefault` | `boolean` | デフォルトフラグ |
| `domainBindings` | `string[]` | 紐付けドメイン一覧 |

## 関数一覧

### `createProfileManager(storage, masterPassword): ProfileManager`
- **インプット**: `storage: StorageAPI`, `masterPassword: MasterPasswordManager`
- **アウトプット**: `ProfileManager` インスタンス
- **説明**: プロファイル管理オブジェクトを生成。内部でencrypt/decrypt用のヘルパーを持つ。

### `createProfile(profile): Promise<Profile>`
- **インプット**: `profile: Profile` - プロファイルデータ
- **アウトプット**: 作成されたプロファイル（createdAt/updatedAtが付与される）
- **説明**: プロファイルを暗号化して保存し、索引に追加する。isDefaultがtrueならデフォルトIDも更新。

### `getProfile(id): Promise<Profile | null>`
- **インプット**: `id: string` - プロファイルID
- **アウトプット**: 復号されたプロファイル、存在しなければ`null`
- **説明**: ストレージから暗号化データを取得し、復号して返す。

### `updateProfile(id, updates): Promise<Profile>`
- **インプット**: `id: string` - 更新対象ID、`updates: Partial<Profile>` - 更新内容
- **アウトプット**: 更新後のプロファイル
- **説明**: 既存データとマージして再暗号化・保存。IDの変更は不可。updatedAtを自動更新。

### `deleteProfile(id): Promise<void>`
- **インプット**: `id: string` - 削除対象ID
- **アウトプット**: なし
- **説明**: 暗号化データと索引エントリを削除。デフォルトプロファイルの場合はデフォルト設定も削除。

### `listProfiles(): Promise<ReadonlyArray<{id, name, isDefault}>>`
- **インプット**: なし
- **アウトプット**: プロファイル一覧（id, name, isDefaultのみ）
- **説明**: 索引から一覧を返す。復号不要のため高速。

### `setDefaultProfile(id): Promise<void>`
- **インプット**: `id: string` - デフォルトに設定するプロファイルID
- **アウトプット**: なし
- **説明**: 指定IDをデフォルトに設定。存在しないIDの場合はエラーをスロー。

### `getProfileForDomain(domain): Promise<Profile | null>`
- **インプット**: `domain: string` - ドメイン名
- **アウトプット**: 該当プロファイル、見つからなければ`null`
- **説明**: ドメインに紐付くプロファイルを検索。見つからなければデフォルトプロファイルを返す。
