const objectId = 436535;
const url = `https://collectionapi.metmuseum.org/public/collection/v1.1/objects/${objectId}`;

// 作家リスト（英語名と日本語名のセット）
const artists = [
    { en: "Vincent van Gogh", ja: "フィンセント・ファン・ゴッホ" },
    { en: "Rembrandt", ja: "レンブラント" },
    { en: "Edgar Degas", ja: "エドガー・ドガ" },
    { en: "Katsushika Hokusai", ja: "葛飾北斎" },
    { en: "Utagawa Hiroshige", ja: "歌川広重" },
    { en: "Auguste Renoir", ja: "ピエール＝オーギュスト・ルノワール" },
    { en: "Paul Cézanne", ja: "ポール・セザンヌ" },
    { en: "Albrecht Dürer", ja: "アルブレヒト・デューラー" },
    { en: "Itō Jakuchū", ja: "伊藤若冲" },
    { en: "Joseph Mallord William Turner", ja: "J.M.W.ターナー" }
];

$(function () {
    // プルダウン（#artistSelect）に選択肢を入れる
    artists.forEach(function (artist) {
        $("#artistSelect").append(
            `<option value="${artist.en}">${artist.ja}</option>`
        );
    });

    // プルダウンの選択が変わった瞬間に実行。選ばれた作家の「英語名」と「日本語名」を取得
    $("#artistSelect").on("change", function () {
        $("#output").scrollLeft(0);
        // 新しい作家に切り替わったら0番目に戻す
        currentIndex = 0;
        const selectedEn = $("#artistSelect").val();
        const selectedJa = $("#artistSelect option:selected").text();
        // 検索APIのURLを組み立てる（作家名で検索 ＋ 画像がある作品に限定）
        const searchUrl = `https://collectionapi.metmuseum.org/public/collection/v1.1/search?artistOrCulture=true&hasImages=true&q=${encodeURIComponent(selectedEn)}`;

        // 読み込み中の表示を出しておく
        $("#output").html("<p>作品を読み込み中です...</p>");

        axios
            .get(searchUrl)
            .then(function (response) {
                // 該当した全作品IDの配列（例: [436535, 436524, ...]）
                const allIds = response.data.objectIDs || [];

                // 先頭から20件を取得する
                const targetIds = allIds.slice(0, 20);

                // 20件分のリクエスト（Promise）を配列にまとめる
                const requests = targetIds.map(function (id) {
                    const itemUrl = `https://collectionapi.metmuseum.org/public/collection/v1/objects/${id}`;
                    return axios.get(itemUrl);
                });
                // 20件すべての通信が終わるのを待つ。Promise.allは複数の約束をまとめる専用命令
                return Promise.all(requests);
            })
            // ① IDリストを取る → ② 20件の詳細を取る
            .then(function (responses) {
                // レスポンスの配列から、作品データ本体（response.data）だけを取り出す
                const allWorks = responses.map(function (res) {
                    return res.data;
                });

                // .filter() で「別の作家」と「画像がない作品」をはじく
                const filteredWorks = allWorks.filter(function (work) {
                    // 作家名のチェック。選んだ作家名が artistDisplayName に含まれているか（大文字小文字を区別しない）
                    const isTargetArtist = work.artistDisplayName
                        .toLowerCase()
                        .includes(selectedEn.toLowerCase());

                    // 画像の有無チェック。画像URLが空ではないか
                    const hasImage = work.primaryImageSmall !== "";
                    // 両方OKなら合格（true）を返す
                    return isTargetArtist && hasImage;
                });

                // .sort() で制作年（objectBeginDate）の古い順に並び替え
                filteredWorks.sort(function (a, b) {
                    return a.objectBeginDate - b.objectBeginDate;
                });

                // 画面に表示するHTMLを組み立てる
                if (filteredWorks.length === 0) {
                    $("#output").html("<p>該当する作品が見つかりませんでした。</p>");
                    return;
                }
                // 毎回画面を書き換えず、カード分の文字列をすべて連結してから最後に1回だけ画面に反映するための貯める場所 html
                let html = "";
                filteredWorks.forEach(function (work) {
                    html += `
            <div class="art_container">
              <img src="${work.primaryImageSmall}" alt="${work.title}">
              <div class="panel">
                <p class="artTitle">${work.title}</p>
                <p class="objectDate">${work.objectDate}</p>
                <p class="artistDisplayName">${selectedJa}<span class="f_size-xs">（${work.artistDisplayName}）</span></p>
              </div>
            </div>
          `;
                });

                // 画面に一括で反映する
                $("#output").html(html);
            })

            .catch(function (error) {
                console.log("検索エラー:", error);
                // 追加：読み込み中表示を消してエラーメッセージを出す
                $("#output").html("<p>通信エラーが発生しました。少し時間を置いてから再度お試しください。</p>");
            })
            .finally(function () {
                // 成功失敗に関わらず必ず実行
                console.log("done!");

            });
    });
    // 現在表示している作品の番号（0番目からスタート）
    let currentIndex = 0;

    // 指定した番号の作品カードを画面中央へ移動させる関数
    function moveToCard(index) {
        const cards = $("#output .art_container");
        if (cards.length === 0) return;

        // 右端を超えたら0番目（最初）へ、左端より前に行ったら最後の作品へループ
        if (index >= cards.length) {
            currentIndex = 0;
        } else if (index < 0) {
            currentIndex = cards.length - 1;
        } else {
            currentIndex = index;
        }

        // 対象の作品カードを画面の左右中央に滑らかに移動
        cards[currentIndex].scrollIntoView({
            behavior: "smooth",
            block: "nearest",
            inline: "center"
        });
    }

    // 右ボタン（次の作品へ1つ移動）
    $("#nextBtn").on("click", function () {
        moveToCard(currentIndex + 1);
    });

    // 左ボタン（前の作品へ1つ移動）
    $("#prevBtn").on("click", function () {
        moveToCard(currentIndex - 1);
    });

    // キーボードの左右キーで1つずつ移動
    $(document).on("keydown", function (e) {
        if ($(e.target).is("select, input, textarea")) {
            return;
        }

        if (e.key === "ArrowRight") {
            e.preventDefault();
            moveToCard(currentIndex + 1); // 右キーで1つ次の作品へ
        } else if (e.key === "ArrowLeft") {
            e.preventDefault();
            moveToCard(currentIndex - 1); // 左キーで1つ前の作品へ
        }
    });

    // スマホ画面（767px以下）のとき、headerタップでページ最上部へ移動する
    $("header").on("click", function (e) {
        // 画面幅が767px以下のときだけ実行
        if (window.innerWidth <= 767) {
            // タップされた場所が select（プルダウン）自身ならスクロールしない
            if ($(e.target).closest("#artistSelect").length > 0) {
                return;
            }
            // ページの最上部へなめらかに移動
            $("html, body").animate({ scrollTop: 0 }, 400);
        }
    });

    // ページ読み込み完了時に、自動で「作品表示」ボタンを押す（初期表示：ゴッホ）
    $("#artistSelect").trigger("change");
});
