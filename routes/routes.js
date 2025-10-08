const express = require('express');
const router = express.Router();
const pool = require('../db'); 

// Reusable SQL Query
const gradeAnalysisSQL = (orderByClause = 'r.rid ASC', whereClause = '') => `
    SELECT 
        r.rid, rec.semester, rec.year, rec.class,
        COUNT(DISTINCT r.regno) AS "Total Students",
        
        -- Dynamic Grade Counting using CASE statements
        COUNT(CASE WHEN g.grade = 'A+' THEN 1 END) AS "A+", ROUND(COUNT(CASE WHEN g.grade = 'A+' THEN 1 END) * 100.0 / COUNT(DISTINCT r.regno), 1) AS "A+ %",
        COUNT(CASE WHEN g.grade = 'A' THEN 1 END) AS "A", ROUND(COUNT(CASE WHEN g.grade = 'A' THEN 1 END) * 100.0 / COUNT(DISTINCT r.regno), 1) AS "A %",
        COUNT(CASE WHEN g.grade = 'A-' THEN 1 END) AS "A-", ROUND(COUNT(CASE WHEN g.grade = 'A-' THEN 1 END) * 100.0 / COUNT(DISTINCT r.regno), 1) AS "A- %",
        COUNT(CASE WHEN g.grade = 'B+' THEN 1 END) AS "B+", ROUND(COUNT(CASE WHEN g.grade = 'B+' THEN 1 END) * 100.0 / COUNT(DISTINCT r.regno), 1) AS "B+ %",
        COUNT(CASE WHEN g.grade = 'B' THEN 1 END) AS "B", ROUND(COUNT(CASE WHEN g.grade = 'B' THEN 1 END) * 100.0 / COUNT(DISTINCT r.regno), 1) AS "B %",
        COUNT(CASE WHEN g.grade = 'B-' THEN 1 END) AS "B-", ROUND(COUNT(CASE WHEN g.grade = 'B-' THEN 1 END) * 100.0 / COUNT(DISTINCT r.regno), 1) AS "B- %",
        COUNT(CASE WHEN g.grade = 'C+' THEN 1 END) AS "C+", ROUND(COUNT(CASE WHEN g.grade = 'C+' THEN 1 END) * 100.0 / COUNT(DISTINCT r.regno), 1) AS "C+ %",
        COUNT(CASE WHEN g.grade = 'C' THEN 1 END) AS "C", ROUND(COUNT(CASE WHEN g.grade = 'C' THEN 1 END) * 100.0 / COUNT(DISTINCT r.regno), 1) AS "C %",
        COUNT(CASE WHEN g.grade = 'C-' THEN 1 END) AS "C-", ROUND(COUNT(CASE WHEN g.grade = 'C-' THEN 1 END) * 100.0 / COUNT(DISTINCT r.regno), 1) AS "C- %",
        COUNT(CASE WHEN g.grade = 'D' THEN 1 END) AS "D", ROUND(COUNT(CASE WHEN g.grade = 'D' THEN 1 END) * 100.0 / COUNT(DISTINCT r.regno), 1) AS "D %",
        COUNT(CASE WHEN g.grade = 'F' THEN 1 END) AS "F", ROUND(COUNT(CASE WHEN g.grade = 'F' THEN 1 END) * 100.0 / COUNT(DISTINCT r.regno), 1) AS "F %",
        
        ROUND(AVG(g.gpa), 2) AS "Average GPA"

    FROM (
        SELECT 
            cm.rid, cm.regno, 
            SUM(d.total) AS "Total Marks",
            CEIL(SUM(cm.marks)) AS "Obtained Marks", 
            ROUND((SUM(cm.marks) * 100.0)::numeric / SUM(d.total)::numeric, 1) AS "percentage"
        FROM cmarks cm
        JOIN cdist d ON cm.rid = d.rid AND cm.hid = d.hid
        GROUP BY cm.rid, cm.regno
    ) r
    JOIN recap rec ON r.rid = rec.rid
    LEFT JOIN grade g ON r.percentage BETWEEN g.start AND g."end" 

    ${whereClause} 

    GROUP BY r.rid, rec.semester, rec.year, rec.class
    HAVING COUNT(DISTINCT r.regno) > 0 AND AVG(g.gpa) IS NOT NULL 
    ORDER BY ${orderByClause}
`;

// GET /api/students/years => Get all distinct years
router.get('/years', async (req, res) => {
    try {
        const result = await pool.query('SELECT DISTINCT year FROM recap ORDER BY year DESC');
        res.json(result.rows);
    } catch (err) {
        console.error('Error fetching years:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// GET /api/students/classes/:year => Get distinct classes for a year
router.get('/classes/:year', async (req, res) => {
    const { year } = req.params;
    try {
        const result = await pool.query(
            'SELECT DISTINCT class FROM recap WHERE year = $1 ORDER BY class',
            [year]
        );
        res.json(result.rows);
    } catch (err) {
        console.error('Error fetching classes:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// GET /api/students/semesters/:year/:class => Get distinct semesters for year/class
router.get('/semesters/:year/:class', async (req, res) => {
    const { year, class: className } = req.params;
    try {
        const result = await pool.query(
            'SELECT DISTINCT semester FROM recap WHERE year = $1 AND class = $2 ORDER BY semester',
            [year, className]
        );
        res.json(result.rows);
    } catch (err) {
        console.error('Error fetching semesters:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// GET /api/students/recapid/:year/:class/:semester => Get the single RID for the full selection
router.get('/recapid/:year/:class/:semester', async (req, res) => {
    const { year, class: className, semester } = req.params;
    try {
        const result = await pool.query(
            'SELECT rid FROM recap WHERE year = $1 AND class = $2 AND semester = $3 LIMIT 1',
            [year, className, semester]
        );
        res.json(result.rows[0] || {});
    } catch (err) {
        console.error('Error fetching single RID:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// GET /api/students/grade-analysis/rid/:rid => Analysis for one RID
router.get('/grade-analysis/rid/:rid', async (req, res) => {
    const { rid } = req.params;
    try {
        const whereClause = `WHERE r.rid = ${rid}`; 
        const result = await pool.query(gradeAnalysisSQL('r.rid ASC', whereClause));
        res.json(result.rows);
    } catch (err) {
        console.error('Error in single RID grade analysis:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
});


// GET /api/students/rid/:rid/students
router.get('/rid/:rid/students', async (req, res) => {
    const { rid } = req.params;
    try {
        const result = await pool.query(`
            SELECT 
            cm.regno, s.name, r.semester, r.year, r.class, SUM(cd.total) "Total Marks", SUM(cm.marks) "Obtained Marks"
            FROM 
            cmarks cm 
            JOIN student s ON cm.regno = s.regno 
            JOIN recap r ON cm.rid = r.rid 
            JOIN cdist cd ON cm.rid = cd.rid AND cm.hid = cd.hid
            WHERE cm.rid = $1
            GROUP BY cm.rid, cm.regno, s.name, r.semester, r.year, r.class
        `, [rid]);
        res.json(result.rows);
    } catch (err) {
        console.error('Error fetching students for rid:', err);
        res.status(500).json({ error: 'Internal server error' });
    }
});

module.exports = router;