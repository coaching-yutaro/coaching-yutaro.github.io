// アンケートの質問（Google フォームと題・選択肢を1文字もちがわないようにする。tests/ で確かめる）
// 題と選択肢は 申し込みフォーム_作る.gs と同じ。
// entry 番号と FORM_ACTION は、Google フォームを作ったら tools/form_items.mjs で本物に入れかえる。
// それまでは仮（FORM_ACTION が空のあいだは、ページから送れない）。

export const FORM_ACTION = 'https://docs.google.com/forms/d/e/1FAIpQLSelPJ8smkgGO4itT80Fc4oLn1QKReG0mnj0Smf2vtCC3lV78A/formResponse';

export const QUESTIONS = [
  { entry: 275951407, type: 'text', title: 'X の ID', help: 'DM でご連絡します。@ のあとの名前を書くか、プロフィールのリンクを貼るか、下のボタンでプロフィールのスクショを選んでください。', placeholder: '@Coaching_yutaro', required: true },
  // 本人 2026-12-17「ここでお金が発生すると思ってしまう人がいそう」→ help を足した
  { entry: 1483390426, type: 'radio', title: 'コース', help: 'ここで選んでも、お金はかかりません。', required: true,
    choices: ['2時間 5,000円（おすすめ）', '1時間 3,000円（サクッと）'] },
  // 本人 2026-12-17「支払い方法を決める欄も欲しい」「その他を追加して、それが何か書いてもらう」「ボイスチャットを繋いでからでも可能と付け足して」
  // Google フォームでは「記述（1行）・任意」（公開中のページから送っても止まらないように）。必須かどうかはページで見る（must）。届く文は「PayPay」「銀行振込」「その他：〇〇」
  { entry: 581512147, type: 'text', title: 'お支払い方法', help: 'お支払いは、日程が決まってからの先払い、またはボイスチャットをつないでからでも大丈夫です。', required: false, must: true,
    pay: ['PayPay', '銀行振込', 'その他'] },
  { entry: 881342497, type: 'list', title: '今のランク', required: true,
    choices: ['ルーキー', 'ブロンズ', 'シルバー', 'ゴールド', 'プラチナ', 'ダイヤ', 'マスター', 'プレデター', 'ランクはやっていない'] },
  { entry: 1359217674, type: 'list', title: '遊んでいる機種', required: true,
    choices: ['PS5', 'PS4', 'Switch', 'Xbox', 'PC（PAD）'] },
  { entry: 442194414, type: 'para', title: '今の感度で、上手くいっていないところ', placeholder: '例：近くの撃ち合いで、エイムが追いつかない', required: true },
  { entry: 1065755065, type: 'para', title: 'コーチングのあと、どう変わりたいか', placeholder: '例：撃ち合いで勝てるエイムになって、マスターに行きたい', required: true },
  { entry: 880662341, type: 'para', title: '希望の日時', placeholder: '例：平日の21時以降、土日ならいつでも', required: true },
  { entry: 604147263, type: 'agree', title: 'DM の設定', required: true,
    choices: ['@Coaching_yutaro から DM を受け取れる設定にしました'] },
];
