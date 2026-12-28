# Lists what handoff.json lacks against the contract, which is the only list of fields.
# In the contract, text holds a {{description}} and a list holds one example item. "none" or
# "not applicable" is a value only where the description offers it or the list starts with "none".
def absent($path): "\($path): missing, empty or not allowed here";

def lacks($contract; $value; $path):
  if ($contract | type) == "object" then
    ($value | if type == "object" then . else null end) as $object
    | $contract | keys_unsorted[] as $key
    | lacks($contract[$key]; $object[$key]; if $path == "" then $key else "\($path).\($key)" end)
  elif ($contract | type) == "array" then
    if $value == "none" and $contract[0] == "none" then empty
    elif ($value | type) != "array" or ($value | length) == 0 then absent($path)
    else range($value | length) as $i | lacks($contract[-1]; $value[$i]; "\($path)[\($i)]")
    end
  elif ($value | type) == "number" then empty
  elif ($value | type) != "string" or ($value | test("^\\s*$|\\{\\{|^\\s*todo[.?]?\\s*$|^\\s*(tbd|undecided|to be decided)\\b"; "i")) then absent($path)
  elif ($value | ascii_downcase) as $text
    | ["none", "not applicable"] | any(. as $word | $text == $word and ($contract | contains($word) | not))
  then absent($path)
  else empty
  end;

def malformed:
  ((.approval?.source? | objects) // {}) as $source
  | (if $source.kind == "canvas" then
      (.frames | arrays | to_entries[] | select(.value.sha256? | tostring | test("^[0-9a-f]{64}$") | not)
        | "frames[\(.key)].sha256: not a SHA-256, which a canvas source needs")
    elif $source.kind == "commit" then
      ($source.version | select(tostring | test("^[0-9a-f]{40}$") | not)
        | "approval.source.version: not a full commit SHA")
    else "approval.source.kind: not canvas or commit"
    end),
    (.baseCommit | select(tostring | test("^[0-9a-f]{40}$") | not) | "baseCommit: not a full commit SHA"),
    (.approval?.date? | select(tostring | test("^\\d{4}-\\d{2}-\\d{2}$") | not) | "approval.date: not YYYY-MM-DD");

[lacks($contract[0]; .; ""), malformed]
| if length == 0 then "handoff.json is complete" else "handoff.json is incomplete:\n\(join("\n"))\n" | halt_error(1) end
