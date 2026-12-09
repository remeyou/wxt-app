import { storage } from "#imports";
import { Status } from "@/utils/constants";
import { saveAs } from "file-saver";
import { $ } from "jquery";
import { useEffect, useState } from "react";
import "./App.css";

type TorrentList = {
  title: string;
  torrentLink: string;
  magnetLink: string;
  status: Status;
}[];

const nyaasiSettings = storage.defineItem("local:nyaasiSettings", {
  fallback: { markedID: "" },
});

function App() {
  const [hover, setHover] = useState(false);
  const [list, setList] = useState<TorrentList>([]);
  const [copy, setCopy] = useState(false);

  const init = async () => {
    $(".wxt-tool").remove();
    const result: TorrentList = [];
    const values = await nyaasiSettings.getValue();
    $("tr[class]").each((i, el) => {
      const $el = $(el);
      const $title = $el.find("a[href*='view']");
      const href = $title.attr("href");
      const $parent = $title.parent();
      const initial = $parent.next().css("background-color");
      $parent.css(
        "background-color",
        href === values.markedID ? "lightyellow" : initial,
      );
      const $mark = $("<span>📌</span>")
        .addClass("wxt-tool")
        .css("display", "none")
        .off("click")
        .on("click", async () => {
          await nyaasiSettings.setValue({ ...values, markedID: href ?? "" });
          init();
        })
        .appendTo($parent);
      $el
        .off("mouseenter")
        .off("mouseleave")
        .on("mouseenter", () => {
          $mark.css("display", "inline");
        })
        .on("mouseleave", () => {
          $mark.css("display", "none");
        });
      result.push({
        title: $title.text() ?? "",
        torrentLink: $el.find("a[href$='torrent']").attr("href") ?? "",
        magnetLink: $el.find("a[href^='magnet']").attr("href") ?? "",
        status: Status.Init,
      });
    });
    setList(result);
  };

  useEffect(() => {
    init();
  }, []);

  const torrents = list.filter(({ torrentLink }) => torrentLink);
  async function downloadAllTorrents() {
    for await (const [idx, { torrentLink, title }] of torrents.entries()) {
      let status: Status;
      try {
        saveAs(
          await (await fetch(location.origin + torrentLink)).blob(),
          title + ".torrent",
        );
        status = Status.Done;
      } catch (error) {
        console.error("Download error", error);
        status = Status.Error;
      } finally {
        setList((prev) =>
          prev.map((v, i) => (i == idx ? { ...v, status } : v)),
        );
      }
    }
  }

  const onlyMagnetLinks = list.filter(
    ({ torrentLink, magnetLink }) => !torrentLink && magnetLink,
  );
  function copyAllOnlyMagnetLinks() {
    navigator.clipboard
      .writeText(
        onlyMagnetLinks
          .map(({ title, magnetLink }) => title + "\n" + magnetLink + "\n")
          .join(""),
      )
      .then(() => setCopy(true))
      .catch(console.error);
  }

  return (
    <div
      id="wxt-root"
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
    >
      {hover ? (
        <div>
          {torrents.some(({ status }) => status !== Status.Init) ? (
            <ol>
              {torrents.map(({ title, status }) => (
                <li key={title}>
                  {title}...{status === Status.Done && <span>✅</span>}
                  {status === Status.Error && <span>❌</span>}
                </li>
              ))}
            </ol>
          ) : (
            <a onClick={downloadAllTorrents}>Download all torrents</a>
          )}
          {Boolean(onlyMagnetLinks.length) && (
            <div>
              {copy ? (
                <span>{onlyMagnetLinks.length} magnet link(s) copied.</span>
              ) : (
                <a onClick={copyAllOnlyMagnetLinks}>
                  Copy all only magnet links
                </a>
              )}
            </div>
          )}
        </div>
      ) : (
        <div>🛠️</div>
      )}
    </div>
  );
}

export default App;
