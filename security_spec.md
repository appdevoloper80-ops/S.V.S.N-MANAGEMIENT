# Security Specification for SVSN Siddhartha Pro - Attendance Tracking

## 1. Data Invariants
1. **Attendance Bound**: Only registered and signed-in instructors/teachers may submit daily attendance checklists.
2. **Valid Status Constraints**: Student attendance is restricted strictly to `PRESENT`, `ABSENT`, or `LATE` values. No custom statuses.
3. **Identity Pinning**: A teacher can only log and modify entries under their own authenticated `markedBy` ID tag.
4. **Immutability of Identity**: `studentId` and `date` are locked on update to prevent tampering of historical logs.
5. **No Spoofing / Shadow Fields**: Strict JSON key-checks enforce that no administrative overrides or shadow fields are injected into payloads.

## 2. The "Dirty Dozen" Malicious Payloads Checked & Denied
1. **Unsigned-In Write**: Creating attendance without authorization.
2. **Custom Status Injection**: Attempting `status: "SUSPENDED"`.
3. **Truncated Fields**: Missing `markedBy` or `updatedAt` to bypass attribution.
4. **Shadow Field Injection**: Inserting `"isAdmin": true` in the record.
5. **Malicious Record ID**: Recording an ID of 5KB characters to consume DB indexing resources.
6. **Immutable Tampering**: Changing `studentId` on an existing history record.
7. **Date Shifting**: Updating `date` of a published attendance record.
8. **Spoofed attribution**: Creating an entry where `markedBy` is pinned to another staff member's ID.
9. **Mismatched Server Timestamps**: Forcing client-generated future/past dates for `updatedAt`.
10. **Type Poisoning**: Sending `status` as a boolean (`true`) or list of strings.
11. **Size Limit Overrun**: Writing a `class` name exceeding 32 letters.
12. **Foreign Data Query**: Attempting blanket listing without authenticated tokens.

## 3. Recommended Rules Verification Suite
Verification can be run using custom firebase assertions checking `isValidAttendance(data)`. Rules mathematically enforce standard ABAC compliance.
