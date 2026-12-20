export type CountyName = string;

export type FireDanceEvent = {
  videoSeason?: string;
  videoTitle?: string;
  videoDate?: string;
  videoLinks?: import("./services/recordings").Recording[];
  id: string;
  county: CountyName;
  title: string;
  date: string;
  endDate?: string | null;
  venue: string;
  type: "workshop" | "jam" | "performance" | "festival" | "competition";
  summary: string;
  link: string;
  clubId?: string | null;
  clubName?: string | null;
  calendarTitle?: string | null;
  calendarTone?: string | null;
};

export type CalendarEventTone = "blue" | "red" | "orange" | "purple";

export type EventDateFilter = "all" | "active" | "past";

export type FireDanceClub = {
  id: string;
  schoolName: string;
  clubName: string;
  county: CountyName;
  summary: string;
  instagramUrl: string | null;
  youtubeUrl: string | null;
  status?: "draft" | "published" | "archived";
};

export type CountyFeatureProperties = {
  COUNTYSN?: string;
  COUNTYNAME?: string;
  name?: string;
};

export type CountyFeature = GeoJSON.Feature<
  GeoJSON.Geometry,
  CountyFeatureProperties
>;

