const express = require('express');
const { Pool } = require('pg');
require('dotenv').config();

const app = express();
app.use(express.json());

// Konfigurasi koneksi Neon Database
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: {
    require: true,
  },
});

app.get('/api/loans/top-borrowers', async (req, res) => {
  try {
    const query = `
      WITH MemberLoanStats AS (
          SELECT 
              member_id, 
              COUNT(id) AS total_loans, 
              MAX(loan_date) AS last_loan
          FROM loans
          GROUP BY member_id
          ORDER BY total_loans DESC
          LIMIT 3
      ),
      FavoriteBooks AS (
          SELECT 
              member_id, 
              book_id,
              ROW_NUMBER() OVER(PARTITION BY member_id ORDER BY COUNT(id) DESC) as rank
          FROM loans
          GROUP BY member_id, book_id
      )
      SELECT 
          m.id, m.name, m.email, m.phone, -- Sesuaikan dengan kolom tabel members Anda
          mls.total_loans, 
          mls.last_loan, 
          b.title AS favorite_book
      FROM MemberLoanStats mls
      JOIN members m ON mls.member_id = m.id
      JOIN FavoriteBooks fb ON mls.member_id = fb.member_id AND fb.rank = 1
      JOIN books b ON fb.book_id = b.id
      ORDER BY mls.total_loans DESC;
    `;

    const { rows } = await pool.query(query);

    // Format output sesuai kriteria JSON yang diminta
    const formattedData = rows.map(row => ({
      member_data: {
        id: row.id,
        name: row.name,
        email: row.email,
        phone: row.phone
      },
      total_loans: parseInt(row.total_loans),
      favorite_book: row.favorite_book,
      last_loan_date: row.last_loan
    }));

    res.status(200).json({
      success: true,
      message: "Berhasil mengambil data Top 3 Peminjam",
      data: formattedData
    });

  } catch (error) {
    console.error("Database Error:", error);
    res.status(500).json({ success: false, message: "Terjadi kesalahan pada server." });
  }
});

// Vercel serverless export
module.exports = app;