const bcrypt = require('bcryptjs');

// Demo accounts + rooms (only created when missing)
module.exports = async function seed(repo) {
  const accounts = [
    // Test users required by the Lab Final brief (login with username + password)
    { name: 'M. Saad Mehmood', username: 'student1', email: 'student1@cui.edu.pk', password: 'pass1234', role: 'student', registrationNo: 'SP23-BAI-036' },
    { name: 'Staff One', username: 'staff1', email: 'staff1@cui.edu.pk', password: 'pass1234', role: 'staff' },
    { name: 'Admin User', email: 'admin@cui.edu.pk', password: 'admin123', role: 'admin' },
    { name: 'Staff Member', email: 'staff@cui.edu.pk', password: 'staff123', role: 'staff' },
    { name: 'Saad Mehmood', email: 'student@cui.edu.pk', password: 'student123', role: 'student', registrationNo: 'SP23-BAI-036' },
  ];
  for (const a of accounts) {
    if (!(await repo.users.findByEmail(a.email))) {
      const { password, ...rest } = a;
      await repo.users.create({ ...rest, passwordHash: await bcrypt.hash(password, 10) });
    }
  }
  if (!(await repo.rooms.list()).length) {
    const rooms = [
      { name: 'Library Study Room 1', building: 'Library', floor: 1, capacity: 6, amenities: ['Whiteboard', 'Power sockets'], description: 'Quiet group room near the entrance.' },
      { name: 'Library Study Room 2', building: 'Library', floor: 2, capacity: 4, amenities: ['Whiteboard'], description: 'Small room for pair work.' },
      { name: 'CS Block Discussion Room', building: 'CS Block', floor: 3, capacity: 10, amenities: ['Projector', 'Whiteboard', 'AC'], description: 'Large room with projector.' },
      { name: 'EE Block Seminar Room', building: 'EE Block', floor: 1, capacity: 20, amenities: ['Projector', 'AC', 'Sound system'], description: 'Seminar room for presentations and group rehearsals.' },
      { name: 'Library Silent Pod A', building: 'Library', floor: 3, capacity: 1, amenities: ['Desk lamp', 'Power sockets'], description: 'Single-person pod for focused study.' },
      { name: 'Library Silent Pod B', building: 'Library', floor: 3, capacity: 1, amenities: ['Desk lamp'], description: 'Single-person pod next to the reference section.' },
      { name: 'Management Sciences Huddle Room', building: 'MS Block', floor: 2, capacity: 8, amenities: ['Whiteboard', 'TV screen'], description: 'Huddle room with a wall-mounted screen.' },
      { name: 'Software Engineering Lab Annex', building: 'CS Block', floor: 1, capacity: 12, amenities: ['Desktop PCs', 'AC'], description: 'Annex with PCs for project work.' },
    ];
    for (const r of rooms) await repo.rooms.create({ isActive: true, ...r });
  }
};
