# AutoForm AI - 要件定義書

## 1. プロダクト概要

### 1.1 プロダクト名
**AutoForm AI** - AI駆動フォーム自動入力Chrome拡張機能

### 1.2 コンセプト
従来のフォーム自動入力ツール（RoboForm等）はHTMLの`name`属性やフィールドタイプの
ルールベースマッチングに依存しており、非標準フォームで空欄が多発する。
AutoForm AIはLLMでフォームのコンテキスト（ラベル、周辺テキスト、フォーム目的）を
意味的に理解し、高精度でフィールドを判別・自動入力する。

### 1.3 ターゲットユーザー
- **Phase 1**: 開発者自身（個人利用・dogfooding）
- **Phase 2**: 日本国内の個人ユーザー（フリーランス、転職活動者、EC利用者）
- **Phase 3**: グローバル展開

### 1.4 競合との差別化

| 観点 | RoboForm等 | AutoForm AI |
|------|-----------|-------------|
| フィールド判別 | ルールベース（name/type属性） | LLMによる意味的理解 |
| 非標準フォーム | 空欄多発 | 高精度対応 |
| 日本語フォーム | 対応弱い | ネイティブ対応（姓名分離、フリガナ等） |
| 動的フォーム | 対応困難 | DOM変更検知+再解析 |
| フォーム目的理解 | なし | ページコンテキストから推論 |

---

## 2. 機能要件

### 2.1 コア機能

#### F1: インタビュー形式プロフィール登録
- 初回起動時にチャット形式で個人情報を収集
- カテゴリごとに段階的に質問（基本情報 → 住所 → 勤務先 → ...）
- **各項目にスキップ機能**を設置（「この情報は登録しない」ボタン）
- 登録後もいつでも編集・追加・削除可能
- 複数プロフィール対応（仕事用・プライベート用等）

#### F2: AI フォーム解析・自動入力
- ページ上のフォームを自動検出
- フォームフィールドの情報をJSON化（label, placeholder, name, type, autocomplete, 周辺テキスト）
- ページのコンテキスト情報を取得（タイトル、h1/h2、フォームaction URL）
- LLMにフィールド情報+ユーザープロフィールを送信
- LLMが返すマッピング結果に基づいてフォームを自動入力
- **入力前プレビュー**: 入力内容を確認してから実行（ワンクリックで全入力 or 個別承認）

#### F3: 入力実行・補正
- マッピング結果に基づくフォーム入力の実行
- input, select, textarea, radio, checkbox 全タイプ対応
- React/Vue等のSPAフォーム対応（ネイティブイベントディスパッチ）
- 入力後のユーザー補正を学習（次回同サイトで精度向上）

#### F4: サイト別学習・キャッシュ
- 同一フォーム構造のマッピング結果をキャッシュ（API呼び出し削減）
- ユーザー補正をサイト別に記録
- 頻繁に使うサイトはワンクリックで即入力

### 2.2 プロフィールデータスキーマ

```
Profile {
  // === 基本情報（必須カテゴリ） ===
  basic: {
    lastName: string          // 姓
    firstName: string         // 名
    lastNameKana: string      // 姓（カナ）
    firstNameKana: string     // 名（カナ）
    lastNameRomaji: string    // 姓（ローマ字）
    firstNameRomaji: string   // 名（ローマ字）
    email: string             // メールアドレス
    emailSub: string          // サブメールアドレス
    phone: string             // 電話番号
    phoneMobile: string       // 携帯電話番号
    birthday: Date            // 生年月日
    gender: string            // 性別
    nationality: string       // 国籍
  }

  // === 住所 ===
  address: {
    postalCode: string        // 郵便番号
    prefecture: string        // 都道府県
    city: string              // 市区町村
    town: string              // 町名・番地
    building: string          // 建物名・部屋番号
    // 英語住所
    addressLine1: string
    addressLine2: string
    state: string
    country: string
  }

  // === 勤務先（任意） ===
  work: {
    company: string           // 会社名
    department: string        // 部署
    title: string             // 役職
    companyPhone: string      // 会社電話番号
    companyEmail: string      // 会社メール
    companyAddress: Address   // 会社住所（上記と同構造）
    industry: string          // 業種
    employeeCount: string     // 従業員数
  }

  // === 金融情報（任意・高感度） ===
  financial: {
    creditCard: {
      number: string
      name: string
      expiry: string
      // CVVは保存しない（セキュリティポリシー）
    }
    bankAccount: {
      bankName: string
      branchName: string
      accountType: string
      accountNumber: string
      accountHolder: string
    }
  }

  // === SNS・Web（任意） ===
  social: {
    website: string
    twitter: string
    facebook: string
    linkedin: string
    github: string
    instagram: string
  }

  // === カスタムフィールド ===
  custom: {
    [key: string]: string     // ユーザー定義の任意フィールド
  }
}
```

**各カテゴリ・各フィールドに `enabled: boolean` フラグ**を持たせ、
ユーザーが個別に有効/無効を切り替え可能とする。

### 2.3 拡張機能UI

| 画面 | 内容 |
|------|------|
| ポップアップ | メイン操作画面。プロフィール切替、自動入力ボタン、設定アクセス |
| オプションページ | プロフィール編集、セキュリティ設定、サブスクリプション管理 |
| コンテンツオーバーレイ | 入力プレビュー（フォーム上にインライン表示） |
| インタビューUI | 初回セットアップのチャット形式プロフィール登録 |

---

## 3. 非機能要件

### 3.1 セキュリティ

| 項目 | 仕様 |
|------|------|
| 暗号化 | AES-256-GCM（Web Crypto API） |
| 鍵導出 | PBKDF2（SHA-256, 100,000 iterations）from マスターパスワード |
| ストレージ | `chrome.storage.local`（暗号化済みデータのみ） |
| メモリ | 復号データは使用後にクリア、アイドル5分で自動ロック |
| 通信 | LLM API呼び出しはHTTPS必須 |
| CVV | 保存禁止（金融情報のCVVは絶対に保存しない） |
| CSP | `script-src 'self'; object-src 'self'` |
| 権限 | 最小権限原則（`activeTab` + 必要最小限） |

### 3.2 パフォーマンス

| 項目 | 目標値 |
|------|--------|
| フォーム解析→入力完了 | 3秒以内（キャッシュヒット時: 0.5秒以内） |
| ポップアップ表示 | 0.3秒以内 |
| プロフィール暗号化/復号 | 0.5秒以内 |
| メモリ使用量 | 50MB以下 |

### 3.3 対応環境

- Chrome 120+ (Manifest V3)
- 将来: Firefox, Edge, Safari（Manifest V3互換）

### 3.4 対応言語

- Phase 1: 日本語
- Phase 2: 英語
- Phase 3: 多言語（i18n対応）

---

## 4. 技術アーキテクチャ

### 4.1 全体構成

```
┌─────────────────────────────────────────────────┐
│                Chrome Extension                  │
│                                                  │
│  ┌──────────┐  ┌──────────┐  ┌───────────────┐ │
│  │  Popup   │  │ Options  │  │  Content      │ │
│  │  UI      │  │ Page     │  │  Script       │ │
│  │(React)   │  │(React)   │  │               │ │
│  └────┬─────┘  └────┬─────┘  │ ・フォーム検出 │ │
│       │              │        │ ・DOM解析     │ │
│       │              │        │ ・自動入力    │ │
│       │              │        │ ・プレビューUI│ │
│  ┌────┴──────────────┴────┐   └───────┬───────┘ │
│  │    Service Worker       │◄─────────┘         │
│  │                         │                     │
│  │ ・LLM API呼び出し       │                     │
│  │ ・プロフィール管理       │                     │
│  │ ・暗号化/復号           │                     │
│  │ ・キャッシュ管理        │                     │
│  └───────────┬─────────────┘                     │
│              │                                   │
│  ┌───────────┴─────────────┐                     │
│  │  chrome.storage.local   │                     │
│  │  (暗号化済みデータ)      │                     │
│  └─────────────────────────┘                     │
└─────────────────────────────────────────────────┘
              │
              │ HTTPS
              ▼
     ┌─────────────────┐
     │  LLM API        │
     │  (Claude API)   │
     └─────────────────┘
```

### 4.2 技術スタック

| レイヤー | 技術 |
|---------|------|
| UI | React 19 + TypeScript + Tailwind CSS |
| ビルド | Vite + CRXJS（Chrome Extension対応） |
| LLM | Claude API（claude-haiku-4-5 for speed, claude-sonnet-4-6 for accuracy） |
| 暗号化 | Web Crypto API（ネイティブ） |
| ストレージ | chrome.storage.local |
| テスト | Vitest + Playwright |
| 決済（Phase 2） | ExtensionPay + Stripe |

### 4.3 LLM処理フロー

```
1. Content Script
   └─ フォームフィールドを構造化JSON化
      {
        fields: [
          { id: "field1", label: "お名前（姓）", type: "text",
            placeholder: "[REDACTED_LAST_NAME_JP]", autocomplete: "family-name" },
          { id: "field2", label: "", type: "text",
            name: "shimei_kana_sei", placeholder: "" },
          ...
        ],
        pageContext: {
          title: "会員登録 - Example.com",
          headings: ["新規会員登録"],
          formAction: "/api/register"
        }
      }

2. Service Worker → Claude API
   └─ System Prompt:
      「以下のフォームフィールド情報とユーザープロフィールを照合し、
       各フィールドに入力すべき値をJSON形式で返してください。
       確信度が低いフィールドは null とし、理由を添えてください。」

   └─ Response:
      {
        mappings: [
          { fieldId: "field1", profileKey: "basic.lastName",
            value: "[REDACTED_LAST_NAME_JP]", confidence: 0.98 },
          { fieldId: "field2", profileKey: "basic.lastNameKana",
            value: "ヤマダ", confidence: 0.85,
            reasoning: "name属性 'shimei_kana_sei' から姓のカナと推定" },
          ...
        ]
      }

3. Content Script
   └─ プレビュー表示 → ユーザー確認 → 入力実行
```

### 4.4 LLMコスト最適化

| 戦略 | 内容 |
|------|------|
| キャッシュ | フォーム構造のハッシュ → マッピング結果をキャッシュ |
| モデル選択 | 単純フォーム: Haiku（安い・速い）、複雑フォーム: Sonnet |
| バッチ化 | 1フォームの全フィールドを1回のAPI呼び出しで処理 |
| ルール先行 | `autocomplete`属性が明確なフィールドはLLM不要（ルールベースで処理） |
| トークン節約 | フィールド情報を最小限のJSONに圧縮して送信 |

**想定コスト（個人利用）**:
- Haiku: 1回の入力 ≈ 1,000トークン ≈ $0.001
- 月100回利用 ≈ $0.10/月
- Phase 2でユーザー課金時はサブスク料金でカバー

---

## 5. 開発フェーズ

### Phase 1: MVP（個人利用） - 2週間

| # | タスク | 工数 |
|---|--------|------|
| 1.1 | プロジェクトセットアップ（Vite + CRXJS + React + TS） | 0.5日 |
| 1.2 | プロフィールデータモデル + 暗号化ストレージ | 1日 |
| 1.3 | インタビュー形式プロフィール登録UI | 2日 |
| 1.4 | フォーム検出・DOM解析（Content Script） | 1.5日 |
| 1.5 | Claude API連携（フィールドマッピング） | 1.5日 |
| 1.6 | 自動入力エンジン（SPA対応含む） | 1.5日 |
| 1.7 | 入力プレビュー・確認UI | 1日 |
| 1.8 | ポップアップUI | 1日 |
| 1.9 | キャッシュ・学習機能 | 1日 |
| 1.10 | テスト + dogfooding修正 | 2日 |

### Phase 2: 公開・収益化 - 2週間

| # | タスク |
|---|--------|
| 2.1 | Chrome Web Store公開準備（プライバシーポリシー、スクリーンショット） |
| 2.2 | ExtensionPay + Stripe連携 |
| 2.3 | 無料プラン制限（月10回）+ Proプラン |
| 2.4 | ランディングページ作成 |
| 2.5 | 英語対応（i18n） |
| 2.6 | エラーレポーティング（Sentry） |

### Phase 3: 成長 - 継続

| # | タスク |
|---|--------|
| 3.1 | Firefox/Edge対応 |
| 3.2 | チーム・企業向けプラン |
| 3.3 | クラウド同期（バックエンドAPI） |
| 3.4 | フォームテンプレート共有機能 |
| 3.5 | AIモデルの精度改善（ユーザーフィードバック学習） |

---

## 6. 料金プラン（Phase 2）

| プラン | 月額 | 内容 |
|--------|------|------|
| Free | $0 | 月10回の自動入力、1プロフィール |
| Pro | $4.99/月 | 無制限入力、複数プロフィール、サイト別学習 |
| Pro年額 | $39.99/年 | Proの年払い割引（33%OFF） |

---

## 7. リスクと対策

| リスク | 影響 | 対策 |
|--------|------|------|
| LLM APIの障害 | 自動入力不可 | ルールベースフォールバック + オフラインキャッシュ |
| 個人情報漏洩 | 信頼喪失 | ローカル暗号化、API送信は最小限、CVV非保存 |
| Chrome Web Store審査落ち | 公開不可 | ポリシー遵守、最小権限、プライバシー明示 |
| LLMコスト増大 | 赤字 | キャッシュ戦略、ルールベース併用、モデル使い分け |
| SPA対応不備 | 主要サイトで動作せず | React/Vue/Angular個別対応、MutationObserver |

---

## 8. 成功指標

### Phase 1（個人利用）
- 自分の日常フォーム入力の80%をカバー
- 空欄率10%以下（RoboFormの半分以下）

### Phase 2（公開後）
- Chrome Web Store評価 4.5+
- MAU 1,000人
- 有料転換率 5%
- MRR $250（50人 x $4.99）

---

## 9. 費用見積もり

### 開発・運用コスト

| 項目 | 月額 | 備考 |
|------|------|------|
| Claude API（個人利用） | ~$0.10 | Haiku中心、月100回 |
| Claude API（100ユーザー） | ~$10 | キャッシュ活用で削減 |
| Chrome Web Store登録 | $5（初回のみ） | デベロッパー登録料 |
| ExtensionPay | 無料（Stripe手数料のみ） | 3.4% + $0.30/件 |
| ドメイン（LP用） | ~$12/年 | 任意 |

**Phase 1は実質無料**で開発・運用可能（Claude APIの無料枠 or 極小コスト）。

---

## 10. 承認事項

### APIコスト
- **Claude API**: 従量課金。Phase 1は月$0.10未満。既存APIキー使用で追加契約不要
- **ExtensionPay**: 無料。Stripe手数料（3.4%+$0.30）はサブスク収入から引かれる

### 外部サービス
- **Chrome Web Store**: $5の初回登録料が必要（Phase 2時に承認を再取得）
