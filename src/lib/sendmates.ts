export type SendmateRow = {
  request_id: number;
  kind: "match" | "incoming" | "outgoing";
  profile_id: string;
  display_name: string;
  home_region: string | null;
  grade_min: number | null;
  grade_max: number | null;
  instagram_handle: string | null;
  phone: string | null;
  created_at: string;
  i_requested: boolean;
};
