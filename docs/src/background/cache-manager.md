# cache-manager.ts - フォームマッピングキャッシュマネージャー

**ファイル**: `src/background/cache-manager.ts`

フォーム構造ハッシュをキーとしたマッピング結果のキャッシュ管理。キャッシュヒット時はLLM呼び出しをスキップし、高速にマッピングを返す。ユーザー補正の保存・検索と、古いキャッシュの自動削除も担う。

## 依存関係

- `../types/cache.ts` - `FormCache`, `UserCorrection` 型
- `../types/mapping.ts` - `FieldMapping` 型
- `./storage.ts` - `StorageAPI` インターフェース

## 定数

| 定数 | 値 | 説明 |
|---|---|---|
| `CACHE_PREFIX` | `'formCache:'` | ストレージキーのプレフィックス |
| `CORRECTIONS_KEY` | `'corrections'` | ユーザー補正の保存キー |
| `MAX_CACHE_AGE_MS` | `30 * 24 * 60 * 60 * 1000` | キャッシュ最大保持期間（30日） |
| `MIN_HIT_COUNT` | `2` | 削除対象除外の最小ヒット回数 |

## 関数一覧

### `createCacheManager(storage): CacheManager`

- **インプット**: `storage: StorageAPI` - ストレージAPI（chrome.storage.local等の抽象化）
- **アウトプット**: `CacheManager` - キャッシュ操作メソッド群を持つオブジェクト
- **説明**: キャッシュマネージャーを生成するファクトリ関数。

#### CacheManager メソッド

| メソッド | インプット | アウトプット | 説明 |
|---|---|---|---|
| `getCachedMapping` | `formHash: string` | `Promise<FormCache \| null>` | キャッシュ取得。ヒット時に `hitCount` と `lastUsedAt` を更新 |
| `setCachedMapping` | `cache: FormCache` | `Promise<void>` | キャッシュ保存 |
| `invalidateCache` | `formHash: string` | `Promise<void>` | キャッシュ無効化（補正保存時に使用） |
| `addCorrection` | `correction: UserCorrection` | `Promise<void>` | ユーザー補正を追記保存 |
| `getCorrections` | なし | `Promise<readonly UserCorrection[]>` | 全補正を取得 |
| `getCorrectionsByFormHash` | `formHash: string` | `Promise<readonly UserCorrection[]>` | 特定フォームの補正をフィルタ取得 |
| `pruneOldCaches` | なし | `Promise<number>` | 30日経過かつヒット2回未満のキャッシュを削除。削除件数を返す |

### `createFormCache(formHash, url, domain, mappings): FormCache`

- **インプット**:
  - `formHash: string` - フォーム構造のSHA-256ハッシュ
  - `url: string` - フォームが存在するページURL
  - `domain: string` - ドメイン名
  - `mappings: readonly FieldMapping[]` - フィールドマッピング結果
- **アウトプット**: `FormCache` - 新しいキャッシュエントリ
- **説明**: FormCache オブジェクトを生成するヘルパー関数。`createdAt` と `lastUsedAt` に現在時刻を設定し、`hitCount` を `1` で初期化する。

## キャッシュライフサイクル

```
フォーム検出 → ハッシュ計算 → キャッシュ検索
  ├─ ヒット → hitCount++, lastUsedAt更新 → マッピング返却
  └─ ミス → ルール+LLMマッピング → キャッシュ保存
                                     ↓
                              30日後 + hitCount < 2 → pruneOldCaches で削除
```

## 型定義

### `CacheManager`

上記メソッド表を参照。全メソッドが `readonly` で定義されている。
