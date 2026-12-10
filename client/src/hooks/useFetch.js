import { useCallback, useEffect, useRef, useState } from "react";
import api, { errorMessage } from "../api/client";

// GET requests that are running right now, by url. When two components ask for the same
// url at the same moment (e.g. the Navbar badge and the page both reload /connections
// after a live update), they share one request instead of sending two.
const running = new Map();

function sharedGet(url) {
  if (!running.has(url)) {
    running.set(url, api.get(url).finally(() => running.delete(url)));
  }
  return running.get(url);
}

// GET some data with axios and keep track of loading / error state.
// `reloadKey` is in the dependency array: when it changes the data is fetched again
// (pages pass the socket's sessionsVersion so they update live).
export default function useFetch(url, reloadKey) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(Boolean(url));
  const [error, setError] = useState("");
  const [manualReload, setManualReload] = useState(0);
  const lastManualReload = useRef(0);

  useEffect(() => {
    if (!url) return;
    let ignore = false; // a newer request started -> ignore this answer
    setLoading(true);

    // reload() is called right after the user changed something, so it never
    // shares a request that may have started before that change
    const forced = manualReload !== lastManualReload.current;
    lastManualReload.current = manualReload;

    (forced ? api.get(url) : sharedGet(url))
      .then((res) => {
        if (ignore) return;
        setData(res.data);
        setError("");
      })
      .catch((err) => !ignore && setError(errorMessage(err, "Could not load the data.")))
      .finally(() => !ignore && setLoading(false));

    return () => {
      ignore = true;
    };
  }, [url, reloadKey, manualReload]);

  const reload = useCallback(() => setManualReload((n) => n + 1), []);

  return { data, setData, loading, error, reload };
}
