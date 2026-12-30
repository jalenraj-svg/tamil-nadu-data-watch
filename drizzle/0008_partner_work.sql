-- Match the facts picker's priority order so LIMIT can stop the scan early.
-- Leave the PDF check and live reservations to the request.
CREATE INDEX IF NOT EXISTS records_partner_work ON records(
  substr(date,1,4) DESC, coalesce(amount,0) DESC, n DESC
)
WHERE kind='go' AND same_as IS NULL AND length(date)=10
  AND (extra IS NULL OR json_extract(extra,'$.story') IS NULL
       OR (json_extract(extra,'$.story.none') IS NOT NULL
           AND json_extract(extra,'$.story.partner') IS NULL));
