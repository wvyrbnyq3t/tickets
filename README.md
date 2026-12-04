# ENTRY / operations 本番配備

React + TypeScript + Vite を GitHub Pages で配信し、Firebase Authentication、Firestore、Cloud Functions に接続します。Web の入口は Firebase 版に固定しています。

## 1. Firebase を準備する

Firebase Console で対象のプロジェクトを選び、Web アプリを登録します。Authentication で Google プロバイダを有効にし、Firestore のデフォルトデータベースを作成します。Functions のデプロイには Blaze プランが必要です。Authentication の「設定 → 承認済みドメイン」に実際に使う Pages のホスト名（例 owner.github.io）を追加します。独自ドメインの場合はそのホスト名を指定します。

## 2. バックエンドを配備する

Node.js 22、Corepack、Firebase CLI を使用します。既存のプロジェクトに配備すると現在の Firestore Rules が置き換わるため、他アプリと共有している場合はルールを統合してから配備してください。

```sh
corepack enable
cd backend/functions
yarn install --immutable
cd ..
firebase login
firebase deploy --only firestore:rules,firestore:indexes,functions:operate --project YOUR_PROJECT_ID
```

対象ファイルは backend/firestore.rules、backend/firestore.indexes.json、backend/functions/index.mjs です。グループ参加・脱退、チケットのキャンセル、施設での利用認証は Firestore Rules で検証します。抽選・先着順の発券とモバイルオーダーの注文確定・内容変更は operate が処理します。

### アカウントと共有範囲

ゲストは「グループ」から招待コードを発行・入力して参加できます。抽選・先着順・時間指定先着は、個人またはグループの参加者を選択して申し込みます。グループ申込の施設チケットは、対象者に選ばれなかった人を含め、現在のグループメンバー全員がQRを表示し、有効な券をキャンセルできます。脱退後も本人名義の券は個人の取得履歴に残ります。個人申込とモバイルオーダーは本人に紐づきます。

既存の施設チケットは従来の userId で引き続き取得します。旧データから同行者のUIDを推定して共有する処理はありません。新規の入園発券・入園ゲート認証は廃止しました。

## 3. GitHub Pages に公開する

展開したディレクトリの中身を GitHub リポジトリのルートに配置します。.github ディレクトリと yarn.lock も含めます。Settings → Pages → Source で GitHub Actions を選択します。Settings → Secrets and variables → Actions → Variables に次の Repository variables を登録します。

| 変数 | Firebase Web アプリの設定値 |
| --- | --- |
| VITE_FIREBASE_API_KEY | apiKey |
| VITE_FIREBASE_AUTH_DOMAIN | authDomain |
| VITE_FIREBASE_PROJECT_ID | projectId |
| VITE_FIREBASE_APP_ID | appId |

これらはブラウザ用の公開設定です。サービスアカウント鍵を入力しないでください。main への push または Actions の「Deploy ENTRY to GitHub Pages」からビルド・公開できます。ブランチ名が異なる場合は pages.yml の branches を合わせます。公開 URL はワークフローの deploy ジョブに表示されます。相対アセットパスと HashRouter によりリポジトリ名を含む URL でも利用できます。

## 4. 初回ログインと確認

Google でログインすると users/{uid} が guest として作成されます。初代管理者の UID を確認し、Firebase Console でそのドキュメントの role のみを admin に変更します。管理画面から販売日、施設と担当者を登録し、別の来場者アカウントで発券・スタッフ認証・注文・受け渡しを確認します。初期の施設・注文・販売日は空です。初回ユーザー登録は Firestore トランザクションで行います。

手元から同じ Firebase に接続するには .env.example を .env.local にコピーし、Web アプリの値を設定して yarn install --immutable、yarn dev を実行します。ローカルログインには localhost も承認済みドメインに登録してください。フロント設定の変更は再ビルド、Rules や Functions の変更はバックエンドの再配備が必要です。

## ユーザープロフィール

Google ログイン時に callable が認証済み UID をキーとして users/{uid} を登録します。初回は uid、displayName、role（guest）、createdAt、updatedAt を保存し、時刻には Firestore のサーバータイムスタンプを使用します。再ログイン時は表示名と更新日時を同期します。

users.role に保存する値は admin、cast、guest の3種類です。管理者はユーザー権限管理で cast を選び、「キャストに担当施設の管理を許可」を設定できます。施設操作には別途 facilityAssignments/{facilityId}/members/{uid} の割り当てが必要です。旧 staff と facility_manager のプロフィールは次回ログイン時に cast に変換し、旧施設管理者には facilityManager を引き継ぎます。

## src のディレクトリ構成

| ディレクトリ | 内容 |
| --- | --- |
| components | Button、QuantityStepper、TicketRail などのUI部品 |
| features | 発券・抽選・注文の業務関数、時間枠の計算、データアクセス |
| libs | firebase/config.ts で Firebase Web アプリの初期化設定を定義 |
| hooks | usePullToRefresh、useOrders、useModel |
| context | 画面間で更新処理を共有する RefreshData |
| pages | 画面と取得フロー。本番の入口は LiveOperations.tsx |
| types | データモデルや画面間で共有する型 |
| styles | FLOCSS の foundation、layout、object、utility |

先着順・時間指定先着の選択画面では提示した枠を保持し、施設の選択、内容確認、発券の操作時に最新の空き状況を確認します。モバイルオーダーは利用時間を選んで「次へ」を押した時に確認し、注文の確定時には Cloud Functions が残数・受付時間をトランザクション内で検証します。
