package com.example.svsn.data.repository;

import com.example.svsn.data.model.Student;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Repository class handling mock student database operations in native Java.
 * Includes student rolls, subjects, and mock marks.
 */
public class StudentRepository {
    private final List<Student> studentsList;

    public StudentRepository() {
        studentsList = new ArrayList<>();
        initializeMockData();
    }

    private void initializeMockData() {
        // Mock student 1 - Sai Kiran in Techno branch (Grade 10, Sec A)
        Map<String, Map<String, Integer>> marks1 = new HashMap<>();
        Map<String, Integer> q1 = new HashMap<>();
        q1.put("Physics", 85);
        q1.put("Mathematics", 92);
        q1.put("English", 78);
        q1.put("Social Studies", 82);
        q1.put("Chemistry", 88);
        marks1.put("QUARTERLY", q1);

        Map<String, Integer> hy1 = new HashMap<>();
        hy1.put("Physics", 89);
        hy1.put("Mathematics", 95);
        hy1.put("English", 80);
        hy1.put("Social Studies", 85);
        hy1.put("Chemistry", 91);
        marks1.put("HALFYEARLY", hy1);

        Student student1 = new Student(
            "stud_1", "Sai Kiran", "sai.kiran", "svsn123", "10", "A", "Techno", marks1
        );

        // Mock student 2 - Priya Verma in Techno branch (Grade 10, Sec A)
        Map<String, Map<String, Integer>> marks2 = new HashMap<>();
        Map<String, Integer> q2 = new HashMap<>();
        q2.put("Physics", 75);
        q2.put("Mathematics", 82);
        q2.put("English", 85);
        q2.put("Social Studies", 90);
        q2.put("Chemistry", 80);
        marks2.put("QUARTERLY", q2);

        Student student2 = new Student(
            "stud_2", "Priya Verma", "priya.v", "priya99", "10", "A", "Techno", marks2
        );

        // Mock student 3 - Rahul Naidu in Apex branch (Grade 9, Sec B)
        Map<String, Map<String, Integer>> marks3 = new HashMap<>();
        Map<String, Integer> q3 = new HashMap<>();
        q3.put("Physics", 90);
        q3.put("Mathematics", 98);
        q3.put("English", 72);
        q3.put("Social Studies", 84);
        q3.put("Chemistry", 89);
        marks3.put("QUARTERLY", q3);

        Student student3 = new Student(
            "stud_3", "Rahul Naidu", "rahul.n", "rahul456", "9", "B", "Apex", marks3
        );

        studentsList.add(student1);
        studentsList.add(student2);
        studentsList.add(student3);
    }

    public List<Student> getStudents() {
        return studentsList;
    }

    public void addStudent(Student student) {
        studentsList.add(student);
    }

    public void updateStudentMarks(String studentId, String exam, String subject, int mark) {
        for (Student s : studentsList) {
            if (s.getId().equals(studentId)) {
                Map<String, Integer> examScores = s.getMarks().get(exam);
                if (examScores == null) {
                    examScores = new HashMap<>();
                    s.getMarks().put(exam, examScores);
                }
                examScores.put(subject, mark);
                break;
            }
        }
    }

    public void deleteStudent(String studentId) {
        studentsList.removeIf(student -> student.getId().equals(studentId));
    }
}
