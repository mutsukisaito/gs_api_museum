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

                // n件分のリクエスト（Promise）を配列にまとめる
                const requests = targetIds.map(function (id) {
                    const itemUrl = `https://collectionapi.metmuseum.org/public/collection/v1/objects/${id}`;
                    return axios.get(itemUrl);
                });
                // 15件すべての通信が終わるのを待つ。Promise.allは複数の約束をまとめる専用命令
                return Promise.all(requests);
            })
            // ① IDリストを取る → ② 15件の詳細を取る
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
    // 右へ移動ボタン（右端まで行ったら左端の先頭に戻る）
    $("#nextBtn").on("click", function () {
        const gallery = $("#output")[0];
        const moveDistance = 660; // 1作品分の幅(600px) + gap(60px)

        // 現在のスクロール位置 + 画面幅 が、全体の横幅のほぼ右端に達しているか判定
        if (gallery.scrollLeft + gallery.clientWidth >= gallery.scrollWidth - 10) {
            gallery.scrollTo({ left: 0, behavior: "smooth" });
        } else {
            gallery.scrollBy({ left: moveDistance, behavior: "smooth" });
        }
    });

    // 左へ移動ボタン（左端にいるときに押したら右端の最後の作品へ移動）
    $("#prevBtn").on("click", function () {
        const gallery = $("#output")[0];
        const moveDistance = 660;

        if (gallery.scrollLeft <= 10) {
            gallery.scrollTo({ left: gallery.scrollWidth, behavior: "smooth" });
        } else {
            gallery.scrollBy({ left: -moveDistance, behavior: "smooth" });
        }
    });
    // キーボードの左右キーで展示を移動する
    $(document).on("keydown", function (e) {
        // プルダウン（#artistSelect）にフォーカスが当たっているときは、選択肢の操作を優先して無効化する
        if ($(e.target).is("select, input, textarea")) {
            return;
        }

        if (e.key === "ArrowRight") {
            e.preventDefault(); // ブラウザ標準の横スクロールと二重に動くのを防ぐ
            $("#prevBtn").trigger("click");
        } else if (e.key === "ArrowLeft") {
            e.preventDefault();
            $("#nextBtn").trigger("click");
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
