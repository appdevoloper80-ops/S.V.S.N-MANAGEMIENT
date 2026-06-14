package com.example.svsn.data.model;

import java.util.HashMap;
import java.util.Map;

/**
 * Student Model representing a student, their details, and their academic marks.
 * Written in standard clear Java for parent and teacher understanding.
 */
public class Student {
    private String id;
    private String name;
    private String username;
    private String passwordPlain;
    private String studentClass; // mapped from 'class'
    private String section;
    private String branch;
    private Map<String, Map<String, Integer>> marks; // Exam -> (Subject -> Score)

    // Standard constructor
    public Student(String id, String name, String username, String passwordPlain, 
                   String studentClass, String section, String branch) {
        this.id = id;
        this.name = name;
        this.username = username;
        this.passwordPlain = passwordPlain;
        this.studentClass = studentClass;
        this.section = section;
        this.branch = branch;
        this.marks = new HashMap<>();
    }

    public Student(String id, String name, String username, String passwordPlain, 
                   String studentClass, String section, String branch, 
                   Map<String, Map<String, Integer>> marks) {
        this.id = id;
        this.name = name;
        this.username = username;
        this.passwordPlain = passwordPlain;
        this.studentClass = studentClass;
        this.section = section;
        this.branch = branch;
        this.marks = marks != null ? marks : new HashMap<>();
    }

    // Getters and Setters with parent-friendly documentation
    public String getId() {
        return id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public String getUsername() {
        return username;
    }

    public void setUsername(String username) {
        this.username = username;
    }

    public String getPasswordPlain() {
        return passwordPlain;
    }

    public void setPasswordPlain(String passwordPlain) {
        this.passwordPlain = passwordPlain;
    }

    public String getStudentClass() {
        return studentClass;
    }

    public void setStudentClass(String studentClass) {
        this.studentClass = studentClass;
    }

    public String getSection() {
        return section;
    }

    public void setSection(String section) {
        this.section = section;
    }

    public String getBranch() {
        return branch;
    }

    public void setBranch(String branch) {
        this.branch = branch;
    }

    public Map<String, Map<String, Integer>> getMarks() {
        return marks;
    }

    public void setMarks(Map<String, Map<String, Integer>> marks) {
        this.marks = marks;
    }
}
