const express = require('express');
const router  = express.Router();
const { createClient } = require('@supabase/supabase-js');

/* ─── Database connection ────────────────────────────────────────────────── */
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_ANON_KEY;
const supabase = createClient(supabaseUrl, supabaseKey);

/* ─── Helper: validate incoming complaint payload ────────────────────────── */
function validatePayload(body) {
  const errors = [];
  const { name, city, mobile, complaint } = body;

  if (!name || typeof name !== 'string' || name.trim().length < 2)
    errors.push('name: must be at least 2 characters.');

  if (!city || typeof city !== 'string' || city.trim().length < 2)
    errors.push('city: must be at least 2 characters.');

  if (!mobile || typeof mobile !== 'string')
    errors.push('mobile: is required.');
  else {
    const cleaned = mobile.replace(/[\s\-()]/g, '');
    if (!/^[0-9+]{10,15}$/.test(cleaned))
      errors.push('mobile: must be a valid number (10–15 digits).');
  }

  if (!complaint || typeof complaint !== 'string' || complaint.trim().length < 20)
    errors.push('complaint: must be at least 20 characters.');

  if (complaint && complaint.trim().length > 500)
    errors.push('complaint: cannot exceed 500 characters.');

  return errors;
}

/* ══════════════════════════════════════════════════════════════════════════
   ROUTES
   ══════════════════════════════════════════════════════════════════════════ */

/**
 * GET /api/complaints
 * Returns all complaints from the database.
 */
router.get('/', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('complaints')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) throw error;

    res.json({
      success: true,
      count: data.length,
      data: data,
    });
  } catch (err) {
    console.error('[Supabase Error]', err);
    res.status(500).json({ success: false, message: 'Failed to fetch complaints.', error: err.message });
  }
});

/**
 * GET /api/complaints/:id
 * Returns a single complaint by ID.
 */
router.get('/:id', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('complaints')
      .select('*')
      .eq('id', req.params.id)
      .single();
    
    if (error) {
      if (error.code === 'PGRST116') { // No rows returned
        return res.status(404).json({
          success: false,
          message: `Complaint with ID "${req.params.id}" not found.`,
        });
      }
      throw error;
    }

    res.json({ success: true, data: data });
  } catch (err) {
    console.error('[Supabase Error]', err);
    res.status(500).json({ success: false, message: 'Failed to fetch complaint.', error: err.message });
  }
});

/**
 * POST /api/complaints
 * Validates and stores a new complaint in Supabase.
 *
 * Expected body:
 *   { name, city, mobile, complaint }
 */
router.post('/', async (req, res) => {
  const errors = validatePayload(req.body);

  if (errors.length > 0) {
    return res.status(400).json({
      success: false,
      message: 'Validation failed.',
      errors,
    });
  }

  const { name, city, mobile, complaint } = req.body;

  try {
    const { data, error } = await supabase
      .from('complaints')
      .insert([
        { 
          name: name.trim(), 
          city: city.trim(), 
          mobile: mobile.trim(), 
          complaint: complaint.trim(),
          follow_up_question: req.body.follow_up_question,
          follow_up_answer: req.body.follow_up_answer
        }
      ])
      .select()
      .single();

    if (error) throw error;

    const savedComplaint = data;

    console.log(`[+] Complaint stored in Supabase → ID: ${savedComplaint.id} | ${savedComplaint.name}`);

    res.status(201).json({
      success: true,
      message: 'Complaint registered successfully.',
      id: savedComplaint.id,
      data: savedComplaint,
    });
  } catch (err) {
    console.error('[Supabase Error] Insert failed:', err);
    res.status(500).json({
      success: false,
      message: 'Failed to save complaint to database.',
      error: err.message,
    });
  }
});

/**
 * DELETE /api/complaints/:id
 * Removes a complaint from Supabase by ID.
 */
router.delete('/:id', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('complaints')
      .delete()
      .eq('id', req.params.id)
      .select()
      .single();

    if (error) {
      if (error.code === 'PGRST116') { // No rows returned
        return res.status(404).json({
          success: false,
          message: `Complaint with ID "${req.params.id}" not found.`,
        });
      }
      throw error;
    }

    console.log(`[-] Complaint removed from Supabase → ID: ${data.id}`);

    res.json({
      success: true,
      message: 'Complaint deleted.',
      data: data,
    });
  } catch (err) {
    console.error('[Supabase Error] Delete failed:', err);
    res.status(500).json({ success: false, message: 'Failed to delete complaint.', error: err.message });
  }
});

module.exports = router;
