import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/apiResponse.js';
import * as courseService from '../services/course.service.js';

export const listCourses = asyncHandler(async (req, res) => {
  const courses = await courseService.listCourses(req.user);
  return sendSuccess(res, { courses });
});

export const createCourse = asyncHandler(async (req, res) => {
  const course = await courseService.createCourse(req.body, req.user);
  return sendSuccess(res, { course }, 201);
});

export const getCourseDetail = asyncHandler(async (req, res) => {
  const data = await courseService.getCourseDetail(req.params.id, req.user);
  return sendSuccess(res, data);
});

export const updateCourse = asyncHandler(async (req, res) => {
  const course = await courseService.updateCourse(req.params.id, req.body, req.user);
  return sendSuccess(res, { course });
});

export const deleteCourse = asyncHandler(async (req, res) => {
  const io = req.app.get('io');
  const result = await courseService.deleteCourse(req.params.id, req.user, req.ip, io);
  return sendSuccess(res, result);
});

export const joinCourse = asyncHandler(async (req, res) => {
  const result = await courseService.joinCourseByCode(req.body.joinCode, req.user);
  return sendSuccess(res, result);
});

export const inviteStudent = asyncHandler(async (req, res) => {
  const result = await courseService.inviteStudentToCourse(req.params.id, req.body.email, req.user);
  return sendSuccess(res, result, 201);
});

export const createAnnouncement = asyncHandler(async (req, res) => {
  const io = req.app.get('io');
  const announcement = await courseService.postAnnouncement(req.params.id, req.body, req.user, io);
  return sendSuccess(res, { announcement }, 201);
});
