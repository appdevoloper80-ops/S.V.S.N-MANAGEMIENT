package com.example.svsn.ui;

import androidx.lifecycle.LiveData;
import androidx.lifecycle.MutableLiveData;
import androidx.lifecycle.ViewModel;
import com.example.svsn.data.model.Student;
import com.example.svsn.data.repository.StudentRepository;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Android Architecture Components ViewModel in native Java.
 * Manages parent search states, student lists, grades, login credentials,
 * and tracks attendance records.
 */
public class AppViewModel extends ViewModel {
    private final StudentRepository repository = new StudentRepository();

    private final MutableLiveData<Student> currentUser = new MutableLiveData<>(null);
    private final MutableLiveData<String> currentRole = new MutableLiveData<>("STUDENT");
    private final MutableLiveData<String> currentBranch = new MutableLiveData<>("Techno");
    private final MutableLiveData<List<Student>> students = new MutableLiveData<>(new ArrayList<>());

    // Simple attendance backing store for phone UI
    // Filtered by: Date -> [StudentId -> Status]
    private final Map<String, Map<String, String>> dailyAttendanceRecords = new HashMap<>();

    public AppViewModel() {
        students.setValue(new ArrayList<>(repository.getStudents()));
    }

    public LiveData<Student> getCurrentUser() {
        return currentUser;
    }

    public LiveData<String> getCurrentRole() {
        return currentRole;
    }

    public LiveData<String> getCurrentBranch() {
        return currentBranch;
    }

    public LiveData<List<Student>> getStudents() {
        return students;
    }

    // Standard business methods
    public boolean login(String username, String passwordPlain, String role, String branch) {
        if ("HEAD".equalsIgnoreCase(role) && "principal".equals(username) && "admin123".equals(passwordPlain)) {
            currentUser.setValue(new Student("principal_id", "Principal Hub", "principal", "admin123", "ALL", "ALL", branch));
            currentRole.setValue("HEAD");
            currentBranch.setValue(branch);
            return true;
        }
        if ("TEACHER".equalsIgnoreCase(role) && "teacher".equals(username) && "teacher123".equals(passwordPlain)) {
            currentUser.setValue(new Student("teacher_id", "Senior Instructor", "teacher", "teacher123", "10", "A", branch));
            currentRole.setValue("TEACHER");
            currentBranch.setValue(branch);
            return true;
        }

        List<Student> activeList = students.getValue();
        if (activeList != null) {
            for (Student s : activeList) {
                if (s.getUsername().equalsIgnoreCase(username) 
                        && s.getPasswordPlain().equals(passwordPlain) 
                        && s.getBranch().equalsIgnoreCase(branch)) {
                    if ("STUDENT".equalsIgnoreCase(role)) {
                        currentUser.setValue(s);
                        currentRole.setValue("STUDENT");
                        currentBranch.setValue(branch);
                        return true;
                    }
                }
            }
        }
        return false;
    }

    public void logout() {
        currentUser.setValue(null);
    }

    public void enrollStudent(String name, String username, String pass, String grade, String section) {
        List<Student> currentList = students.getValue();
        if (currentList == null) {
            currentList = new ArrayList<>();
        }
        String nextId = "stud_" + (currentList.size() + 1);
        Student newStudent = new Student(nextId, name, username, pass, grade, section, currentBranch.getValue());
        
        repository.addStudent(newStudent);
        currentList.add(newStudent);
        students.setValue(new ArrayList<>(currentList));
    }

    public void deleteStudent(String id) {
        repository.deleteStudent(id);
        List<Student> currentList = students.getValue();
        if (currentList != null) {
            currentList.removeIf(s -> s.getId().equals(id));
            students.setValue(new ArrayList<>(currentList));
        }
    }

    public void updateMarks(String studentId, String exam, String subject, int score) {
        repository.updateStudentMarks(studentId, exam, subject, score);
        
        List<Student> currentList = students.getValue();
        if (currentList != null) {
            for (Student s : currentList) {
                if (s.getId().equals(studentId)) {
                    Map<String, Integer> examScores = s.getMarks().get(exam);
                    if (examScores == null) {
                        examScores = new HashMap<>();
                        s.getMarks().put(exam, examScores);
                    }
                    examScores.put(subject, score);

                    // If currently logged-in student, sync view
                    Student activeUser = currentUser.getValue();
                    if (activeUser != null && activeUser.getId().equals(studentId)) {
                        currentUser.setValue(s);
                    }
                    break;
                }
            }
            students.setValue(new ArrayList<>(currentList));
        }
    }

    // Standard attendance helper for parents and teachers
    public void saveAttendance(String date, String studentId, String status) {
        Map<String, String> dateMap = dailyAttendanceRecords.get(date);
        if (dateMap == null) {
            dateMap = new HashMap<>();
            dailyAttendanceRecords.put(date, dateMap);
        }
        dateMap.put(studentId, status);
    }

    public String getAttendanceStatus(String date, String studentId) {
        Map<String, String> dateMap = dailyAttendanceRecords.get(date);
        if (dateMap != null) {
            String status = dateMap.get(studentId);
            if (status != null) {
                return status;
            }
        }
        return "PRESENT"; // Default to present as starting roster state
    }
}
