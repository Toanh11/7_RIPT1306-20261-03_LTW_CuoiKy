import "dotenv/config";
import mongoose from "mongoose";
import MovieImportService from "../services/movieImport.service.js";

// Cách dùng:
//   npm run import:movies                 -> 3 trang mỗi danh sách, bỏ qua phim đã có
//   npm run import:movies -- --pages=5    -> 5 trang (1 trang = 20 phim)
//   npm run import:movies -- --update     -> ghi đè phim đã có
//   npm run import:movies -- --dry        -> chỉ xem trước, không ghi DB
const args = process.argv.slice(2);
const flag = (name) => args.includes(`--${name}`);
const option = (name, fallback) =>
  args.find((arg) => arg.startsWith(`--${name}=`))?.split("=")[1] ?? fallback;

const pages = Math.max(1, Number.parseInt(option("pages", "3"), 10) || 3);
const dry = flag("dry");

const main = async () => {
  if (!process.env.TMDB_API_KEY) throw new Error("Thiếu TMDB_API_KEY trong server/.env");

  if (!dry) {
    const uri = process.env.MONGODB_URI;
    if (!uri) throw new Error("Thiếu MONGODB_URI trong server/.env");
    await mongoose.connect(uri);
  }

  const summary = await MovieImportService.importFromTmdb({
    pages,
    dry,
    update: flag("update"),
    region: option("region", process.env.TMDB_REGION || "US"),
    log: console.log,
  });
  console.table(summary);
};

main()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());