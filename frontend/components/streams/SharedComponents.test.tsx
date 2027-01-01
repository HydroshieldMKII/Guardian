import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  ClickableIP,
  getContentTitle,
  getContentLines,
  formatBitrate,
  getDetailedQuality,
  getProgressPercentage,
} from "@/components/streams/SharedComponents";

describe("ClickableIP", () => {
  it.each([null, "Unknown IP", "Unknown"])("renders %p as plain text", (ip) => {
    render(<ClickableIP ipAddress={ip} />);
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByText(ip ?? "Unknown")).toBeInTheDocument();
  });

  it("opens an ipinfo lookup without bubbling the click", async () => {
    const open = jest.spyOn(window, "open").mockImplementation(() => null);
    const onParentClick = jest.fn();
    const user = userEvent.setup();

    render(
      <div onClick={onParentClick}>
        <ClickableIP ipAddress="8.8.8.8" />
      </div>,
    );
    await user.click(screen.getByRole("button"));

    expect(open).toHaveBeenCalledWith(
      "https://ipinfo.io/8.8.8.8",
      "_blank",
      "noopener,noreferrer",
    );
    expect(onParentClick).not.toHaveBeenCalled();
    open.mockRestore();
  });

  it("works for an IPv6 address", async () => {
    const open = jest.spyOn(window, "open").mockImplementation(() => null);
    const user = userEvent.setup();

    render(<ClickableIP ipAddress="2001:db8::1" />);
    await user.click(screen.getByRole("button"));

    expect(open).toHaveBeenCalledWith(
      "https://ipinfo.io/2001:db8::1",
      "_blank",
      "noopener,noreferrer",
    );
    open.mockRestore();
  });
});

describe("getProgressPercentage", () => {
  it("returns zero without a duration", () => {
    expect(getProgressPercentage(500, 0)).toBe(0);
    expect(getProgressPercentage()).toBe(0);
  });

  it("returns the ratio as a percentage", () => {
    expect(getProgressPercentage(500, 1000)).toBe(50);
  });

  it("never exceeds one hundred", () => {
    expect(getProgressPercentage(5000, 1000)).toBe(100);
  });

  it("treats a missing offset as the start", () => {
    expect(getProgressPercentage(undefined, 1000)).toBe(0);
  });
});

describe("getContentTitle", () => {
  it("joins show, season and episode", () => {
    expect(
      getContentTitle({
        type: "episode",
        grandparentTitle: "Severance",
        parentTitle: "Season 1",
        title: "Good News About Hell",
      }),
    ).toBe("Severance - Season 1: Good News About Hell");
  });

  it("falls through when an episode has no show title", () => {
    expect(getContentTitle({ type: "episode", title: "Orphan" })).toBe(
      "Orphan",
    );
  });

  it("appends the year to a movie", () => {
    expect(
      getContentTitle({ type: "movie", title: "Arrival", year: 2016 }),
    ).toBe("Arrival (2016)");
  });

  it.each([
    [{ type: "movie", title: "Arrival" }, "Arrival"],
    [{ type: "movie" }, "Unknown title"],
    [{ type: "track", grandparentTitle: "Artist" }, "Unknown title"],
    [{ type: "episode", grandparentTitle: "Severance" }, "Severance"],
    [
      { type: "episode", grandparentTitle: "Severance", title: "Pilot" },
      "Severance: Pilot",
    ],
  ])("leaves out what Plex did not send in %j", (session, expected) => {
    expect(getContentTitle(session)).toBe(expected);
  });

  it("renders a track as artist and title", () => {
    expect(
      getContentTitle({
        type: "track",
        grandparentTitle: "Boards of Canada",
        title: "Roygbiv",
        parentYear: 1998,
      }),
    ).toBe("Boards of Canada - Roygbiv (1998)");
  });

  it("renders a track without an artist or a year", () => {
    expect(getContentTitle({ type: "track", title: "Untitled" })).toBe(
      "Untitled",
    );
  });

  it("falls back to a placeholder for an unknown shape", () => {
    expect(getContentTitle({ type: "clip" })).toBe("Unknown title");
  });
});

describe("getContentLines", () => {
  it("leads with the show and follows with season and episode", () => {
    expect(
      getContentLines({
        type: "episode",
        grandparentTitle: "Severance",
        parentTitle: "Season 1",
        title: "Good News About Hell",
      }),
    ).toEqual({
      primary: "Severance",
      secondary: "Season 1 · Good News About Hell",
    });
  });

  it("treats an episode without a show as a plain title", () => {
    expect(getContentLines({ type: "episode", title: "Orphan" })).toEqual({
      primary: "Orphan",
    });
  });

  it("puts the year under a movie", () => {
    expect(
      getContentLines({ type: "movie", title: "Arrival", year: 2016 }),
    ).toEqual({ primary: "Arrival", secondary: "2016" });
  });

  it("leaves the second line out of a movie without a year", () => {
    expect(getContentLines({ type: "movie" })).toEqual({
      primary: "Unknown title",
      secondary: undefined,
    });
  });

  it("puts artist and album under a track", () => {
    expect(
      getContentLines({
        type: "track",
        title: "Roygbiv",
        grandparentTitle: "Boards of Canada",
        parentTitle: "Music Has the Right to Children",
        parentYear: 1998,
      }),
    ).toEqual({
      primary: "Roygbiv",
      secondary: "Boards of Canada · Music Has the Right to Children (1998)",
    });
  });

  it("keeps an album without a year", () => {
    expect(
      getContentLines({
        type: "track",
        title: "Roygbiv",
        parentTitle: "Album",
      }),
    ).toEqual({ primary: "Roygbiv", secondary: "Album" });
  });

  it("falls back to a placeholder", () => {
    expect(getContentLines({ type: "track" })).toEqual({
      primary: "Unknown title",
      secondary: undefined,
    });
    expect(getContentLines({ type: "clip" })).toEqual({
      primary: "Unknown title",
    });
  });
});

describe("formatBitrate", () => {
  it.each([
    [320, "320 kbps"],
    [1000, "1 Mbps"],
    [1411, "1.4 Mbps"],
    [8000, "8 Mbps"],
    [9960, "10 Mbps"],
    [42400, "42 Mbps"],
  ])("formats %d kbps as %s", (kbps, expected) => {
    expect(formatBitrate(kbps)).toBe(expected);
  });
});

describe("getDetailedQuality", () => {
  it("returns null without media", () => {
    expect(getDetailedQuality({})).toBeNull();
    expect(getDetailedQuality({ Media: [] })).toBeNull();
  });

  it("normalizes every field it can read", () => {
    expect(
      getDetailedQuality({
        Media: [
          {
            videoResolution: "1080",
            bitrate: 8000,
            videoCodec: "h264",
            audioCodec: "eac3",
            container: "mkv",
          },
        ],
        Session: { bandwidth: 12000 },
      }),
    ).toEqual({
      resolution: "1080",
      bitrate: "8 Mbps",
      videoCodec: "H264",
      audioCodec: "EAC3",
      container: "MKV",
      bandwidth: "12 Mbps",
    });
  });

  it("reports every missing field as unknown", () => {
    expect(getDetailedQuality({ Media: [{}] })).toEqual({
      resolution: "Unknown",
      bitrate: "Unknown",
      videoCodec: "Unknown",
      audioCodec: "Unknown",
      container: "Unknown",
      bandwidth: "Unknown",
    });
  });
});
