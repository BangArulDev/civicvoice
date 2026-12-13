const {
  heatmapQuerySchema,
  summaryQuerySchema,
  listPublicComplaintsQuerySchema,
  publicComplaintIdParamSchema,
  exportCsvQuerySchema,
} = require('./schema');
const publicService = require('./service');

async function getHeatmap(req, res, next) {
  try {
    const validated = heatmapQuerySchema.parse(req.query);
    const result = await publicService.getHeatmap(validated);
    res.setHeader('Cache-Control', 'public, max-age=30');
    return res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}

async function getSummary(req, res, next) {
  try {
    const validated = summaryQuerySchema.parse(req.query);
    const result = await publicService.getSummary(validated);
    res.setHeader('Cache-Control', 'public, max-age=30');
    return res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}

async function listPublicComplaints(req, res, next) {
  try {
    const validated = listPublicComplaintsQuerySchema.parse(req.query);
    const result = await publicService.listPublicComplaints(validated);
    return res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}

async function getPublicComplaint(req, res, next) {
  try {
    const { id } = publicComplaintIdParamSchema.parse(req.params);
    const result = await publicService.getPublicComplaint(id);
    return res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}

async function exportPublicCsv(req, res, next) {
  try {
    const validated = exportCsvQuerySchema.parse(req.query);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="civicvoice-data-publik.csv"'
    );
    await publicService.streamPublicCsv(validated, res);
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getHeatmap,
  getSummary,
  listPublicComplaints,
  getPublicComplaint,
  exportPublicCsv,
};
