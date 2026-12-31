import { useEffect, useState } from "react";
import { minutes } from "../tripProgress";
import Notice from "../shared/Notice";
import useResource from "../shared/useResource";
import { timetable } from "../api";

export const clock = new Intl.DateTimeFormat("cs-CZ", {
  timeZone: "Europe/Prague",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
function localMinutes() {
  const date = new Date();
  return minutes(clock.format(date)) + date.getSeconds() / 60;
}

export default function useSchedule(path) {
  const { data, error } = useResource(timetable, path);
  const [now, setNow] = useState(localMinutes);
  useEffect(() => {
    const timer = setInterval(() => setNow(localMinutes()), 5000);
    return () => clearInterval(timer);
  }, []);
  return {
    data,
    error,
    now,
    status:
      !data &&
      (error ? (
        <Notice error retry={() => window.location.reload()}>
          Jízdní řád se nepodařilo načíst.
        </Notice>
      ) : (
        <Notice>Načítám jízdní řád…</Notice>
      )),
  };
}
