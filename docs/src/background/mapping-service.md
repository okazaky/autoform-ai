# mapping-service.ts - マッピングサービス（オーケストレーター）

**ファイル**: `src/background/mapping-service.ts`

フォームフィールドマッピングのオーケストレーションサービス。キャッシュ、ルールエンジン、LLM、ユーザー補正、値解決を統合するパイプラインを提供する。

## 依存関係

- `../types/mapping.ts` - `FormField`, `PageContext`, `FieldMapping` 型
- `../types/profile.ts` - `Profile` 型
- `./rule-engine.ts` - `matchFields` 関数
- `./profile-resolver.ts` - `resolveProfileValue` 関数
- `./cache-manager.ts` - `createFormCache`, `CacheManager` 型
- `./claude-api.ts` - `ClaudeApiClient` 型
- `./storage.ts` - `StorageAPI` 型

## 関数一覧

### `createMappingService(config): MappingService`

- **インプット**: `config: MappingServiceConfig` - サービス依存関係の設定
- **アウトプット**: `MappingService` - `analyzeAndMap` メソッドを持つサービスオブジェクト
- **説明**: マッピングサービスを生成するファクトリ関数。

### `analyzeAndMap(fields, pageContext, formHash, profile): Promise<MappingResult>`

`MappingService` のメソッド。

- **インプット**:
  - `fields: readonly FormField[]` - 解析済みフォームフィールド配列
  - `pageContext: PageContext` - ページのURL・タイトル・見出し
  - `formHash: string` - フォーム構造のSHA-256ハッシュ
  - `profile: Profile` - ユーザーのプロフィールデータ
- **アウトプット**: `Promise<MappingResult>` - マッピング結果（マッピング配列、ハッシュ、キャッシュヒットフラグ）
- **説明**: 7ステップのパイプラインでフォームフィールドをプロフィールキーにマッピングし、値を解決する。

#### パイプライン処理フロー

```
Step 1: キャッシュ確認
  ├─ ヒット → プロフィール値を再解決して即返却（cached: true）
  └─ ミス → Step 2 へ

Step 2: ルールエンジンマッチング
  → matchFields() で autocomplete/name/label ベースのマッチング
  → マッチ済みフィールドIDを記録

Step 3: LLMマッピング（未マッチフィールドのみ）
  → claudeApi が設定されていて未マッチフィールドがある場合のみ実行
  → 失敗時はルールのみの結果で続行（フォールバック）
  → 過去のユーザー補正も LLM に渡す

Step 4: ルール + LLM マッピングを結合

Step 5: ユーザー補正を適用
  → 補正があるフィールドは profileKey を上書き（confidence: 1.0）

Step 6: プロフィール値を解決
  → resolveProfileValue() で各マッピングの value を埋める

Step 7: キャッシュ保存
  → createFormCache() でキャッシュエントリを作成・保存
```

## 内部関数（非公開）

### `getProfileKeys(profile): readonly string[]`

- **インプット**: `profile: Profile` - プロフィールデータ
- **アウトプット**: `readonly string[]` - 全プロフィールキーのドット記法パス配列
- **説明**: プロフィールオブジェクトを再帰的に走査し、`{ value, enabled }` 構造を持つフィールドのパスを収集する。`basic`, `address`, `work`, `financial`, `social` の各カテゴリと `custom` フィールドを処理する。LLM に渡すプロフィールキー一覧の生成に使用。

## 型定義

### `MappingServiceConfig`

| フィールド | 型 | 説明 |
|---|---|---|
| `claudeApi` | `ClaudeApiClient \| null` | Claude APIクライアント（null時はLLMスキップ） |
| `cacheManager` | `CacheManager` | キャッシュマネージャー |
| `storage` | `StorageAPI` | ストレージAPI |

### `MappingResult`

| フィールド | 型 | 説明 |
|---|---|---|
| `mappings` | `readonly FieldMapping[]` | 値解決済みマッピング配列 |
| `formHash` | `string` | フォーム構造ハッシュ |
| `cached` | `boolean` | キャッシュヒットしたか |

### `MappingService`

| メソッド | 型 | 説明 |
|---|---|---|
| `analyzeAndMap` | `(fields, pageContext, formHash, profile) => Promise<MappingResult>` | マッピングパイプライン実行 |
