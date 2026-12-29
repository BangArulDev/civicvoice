#!/usr/bin/env bash
# Menjalankan satu skenario k6 sebanyak tiga kali dan menyimpan setiap hasilnya.
# Pemakaian: bash tests/load/uji-ulang.sh <api|public-demo|public-10k>

SCENARIO="$1"
RUNS=3
PAUSE_SECONDS=70 # Lebih lama dari cache publik (60 detik) agar tiap uji mulai dari cache kosong
export BASE_URL="${BASE_URL:-http://localhost:3000/api/v1}"

LOAD_DIR="$(cd "$(dirname "$0")" && pwd)"
RESULT_DIR="$LOAD_DIR/hasil-ulang"

case "$SCENARIO" in
  api) SCRIPT="api-read.js" ;;
  public-demo | public-10k) SCRIPT="public-dashboard.js" ;;
  *)
    echo "Pemakaian: bash tests/load/uji-ulang.sh <api|public-demo|public-10k>"
    exit 1
    ;;
esac

# Hasil lama tidak boleh tertimpa
if ls "$RESULT_DIR/$SCENARIO"-*.json > /dev/null 2>&1; then
  echo "Hasil $SCENARIO sudah ada di $RESULT_DIR. Pindahkan dulu jika ingin mengulang."
  exit 1
fi

if ! curl -sf "$BASE_URL/health" > /dev/null; then
  echo "Backend tidak merespons di $BASE_URL. Jalankan backend lebih dulu."
  exit 1
fi

# Kata sandi diminta saat dijalankan agar tidak tersimpan di berkas atau riwayat terminal
if [ "$SCENARIO" = "api" ]; then
  export TEST_USER_EMAIL="${TEST_USER_EMAIL:-warga.demo@gmail.com}"
  read -rsp "Kata sandi $TEST_USER_EMAIL: " TEST_USER_PASSWORD
  echo
  export TEST_USER_PASSWORD
fi

mkdir -p "$RESULT_DIR"

# Catat lingkungan uji sebagai bukti
{
  echo "Skenario : $SCENARIO"
  echo "Waktu    : $(date '+%Y-%m-%d %H:%M:%S %z')"
  echo "Commit   : $(git -C "$LOAD_DIR" rev-parse --short HEAD)"
  echo "CPU      : $(grep -m1 'model name' /proc/cpuinfo | cut -d: -f2 | xargs) ($(nproc) thread)"
  echo "RAM      : $(free -h | awk '/^Mem:/ {print $2}')"
  echo "Node.js  : $(node --version)"
  echo "k6       : $(k6 version | head -n 1)"
  echo "Ringkasan: $(curl -s "$BASE_URL/public/summary" | cut -c1-120)"
} | tee "$RESULT_DIR/$SCENARIO-lingkungan.txt"

for i in $(seq 1 "$RUNS"); do
  # Jeda juga dipakai sebelum uji pertama karena pencatatan di atas mengisi cache
  echo "Menunggu $PAUSE_SECONDS detik sebelum uji $i dari $RUNS..."
  sleep "$PAUSE_SECONDS"
  # k6 keluar dengan kode bukan nol bila ambang terlewati; uji berikutnya tetap dijalankan
  k6 run --summary-export="$RESULT_DIR/$SCENARIO-$i.json" "$LOAD_DIR/$SCRIPT"
done

echo "Selesai. Hasil tersimpan di $RESULT_DIR"
