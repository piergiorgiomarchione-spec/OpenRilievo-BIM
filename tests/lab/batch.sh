set -e
export CHROME=${CHROME:-}
sed -e '/^const cases=/s/$/.filter(c=>c.id%4===Number(process.env.PART))/' -e 's/^const show=.*/const show=false/' run.mjs > parts.mjs
for j in 0 1 2 3;do PART=$j node parts.mjs "$1" "$2" "$3-$j" & done
wait
cat "$3"-[0-3].jsonl > "$3.jsonl"
wc -l "$3.jsonl"
